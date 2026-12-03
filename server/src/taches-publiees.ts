// Projection des tâches et approbations publiées (Norma 2.4, contrat norma/contrats/taches-v1.md § 1 : `taches_publiees`),
// table `tachesPubliees`. Réécrite :
// - dans la transaction de chaque action qui peut ouvrir, fermer ou réaffecter une tâche (`changeTaches`, server/src/app.ts),
//   d'après l'instantané de l'action et le delta de ses écritures (`jeuApres`, comme les verdicts Go / No Go) ;
// - par une tâche de fond, au démarrage puis tous les quarts d'heure (`planifierTaches`, server/src/index.ts) : échéances
//   franchies (feuille de la semaine passée), comptes connectés par Clavis depuis le passage précédent.
// Une ligne garde son instant de création ; `majLe` ne bouge que si son contenu change. Une tâche qui n'est plus ouverte
// pour personne passe à « faite » (avec le résultat d'une approbation décidée) ou « annulée », et sort de la table 30 jours
// après ; une tâche passée à un autre destinataire disparaît pour l'ancien. Jamais lue pour décider : l'écran relit l'objet.
import { Domain } from '../../shared/domain.ts';
import { issueTache, tachesOuvertes, type CompteTache, type TacheCalculee } from '../../shared/rules/taches-publiees.ts';
import type { CurrentUser, Dataset, ProfilRh } from '../../shared/types.ts';
import { jeuApres } from './cache-instantane.ts';
import { portEcoute } from './config.ts';
import { loadFull } from './dataset.ts';
import type { Db } from './db.ts';
import { lienCursus } from './integrations/microsoft/email.ts';

/** Lecteur interne du service RH : tout le jeu (lecture de la projection, jamais renvoyée à un navigateur). */
export const LECTEUR_TACHES: CurrentUser = { role: 'rh', empId: null, nom: 'Cursus', intitule: 'Tâches publiées', profilRh: 'rh_admin' };

/** Durée pendant laquelle une tâche faite ou annulée reste publiée (« décidé cette semaine », contrat § 1). */
export const GARDE_FERMEES_JOURS = 30;

/** Actions qui peuvent ouvrir, fermer ou réaffecter une tâche publiée : la projection est réécrite dans leur transaction. */
const CHANGE_TACHES = ['absence.', 'temps.', 'frais.', 'demande.', 'entretien.', 'feedback360.', 'evaluation.', 'equipe.', 'employe.', 'compte.',
  'parametres.', 'reprise.'];
export const changeTaches = (action: string) => CHANGE_TACHES.some(p => action.startsWith(p));

/** Adresse publique de Cursus (CURSUS_PUBLIC_URL), sinon l'adresse locale du serveur (développement). */
export const baseLiens = (env: NodeJS.ProcessEnv = process.env) => lienCursus(env) ?? `http://localhost:${portEcoute(env)}`;

interface LigneTache {
  cle: string; tacheId: string; compteId: number; personneId: string | null; pourLeCompteDe: string | null; nature: string; type: string;
  typeLibelle: string; typeLibelleEn: string | null; objetRef: string | null; titre: string; etat: string; resultat: string | null;
  echeance: string | null; priorite: string; actions: string[]; decisionADistance: boolean; sensible: boolean; projet: string | null;
  site: string | null; filiale: string | null; lien: string; version: string; creeLe: string; majLe: string;
}

/** Champs comparés pour savoir si une ligne a changé (tout sauf la clé et les instants). */
const CHAMPS = ['personneId', 'pourLeCompteDe', 'nature', 'type', 'typeLibelle', 'typeLibelleEn', 'objetRef', 'titre', 'etat', 'resultat', 'echeance',
  'priorite', 'actions', 'decisionADistance', 'sensible', 'projet', 'site', 'filiale', 'lien', 'version'] as const;
const identique = (a: LigneTache, b: Partial<LigneTache>) => CHAMPS.every(c => JSON.stringify(a[c] ?? null) === JSON.stringify(b[c] ?? null));

/** Comptes de la base, tels que la projection les lit. */
async function lireComptes(db: Db): Promise<CompteTache[]> {
  return (await db.all<{ id: number; empId: number | null; oid: string | null; profilRh: ProfilRh | null; actif: boolean }>('comptes'))
    .map(c => ({ id: c.id, empId: c.empId, oid: c.oid, profilRh: c.profilRh, actif: !!c.actif }));
}

/**
 * Réécrit la projection, dans la transaction de l'appelant. `depart` : jeu remis à l'action qui vient d'écrire (le jeu des
 * tâches en est dérivé) ; sinon lecture complète. Rend le nombre de lignes ouvertes.
 */
export async function projeterTaches(db: Db, o: { depart?: Dataset; maintenant?: Date; base?: string } = {}): Promise<number> {
  const full = (o.depart && await jeuApres(db, o.depart, LECTEUR_TACHES)) || await loadFull(db, LECTEUR_TACHES);
  const d = new Domain(full);
  const maintenant = (o.maintenant ?? new Date()).toISOString();
  const ouvertes = tachesOuvertes(d, await lireComptes(db), o.base ?? baseLiens());
  const actuelles = new Map((await db.all<LigneTache>('tachesPubliees')).map(l => [l.cle, l]));
  const gardees = new Set<string>(), ouvertesIds = new Set<string>();
  for (const t of ouvertes) {
    const cle = `${t.tacheId}|${t.compteId}`;
    if (gardees.has(cle)) continue;
    gardees.add(cle);
    ouvertesIds.add(t.tacheId);
    const valeurs = versLigne(t);
    const avant = actuelles.get(cle);
    if (!avant) await db.insert('tachesPubliees', { ...valeurs, cle, tacheId: t.tacheId, compteId: t.compteId, creeLe: maintenant, majLe: maintenant });
    else if (!identique(avant, valeurs)) await db.update('tachesPubliees', cle, { ...valeurs, majLe: maintenant });
  }
  const limite = new Date(Date.parse(maintenant) - GARDE_FERMEES_JOURS * 86_400_000).toISOString();
  for (const [cle, l] of actuelles) {
    if (gardees.has(cle)) continue;
    const fermee = l.etat === 'faite' || l.etat === 'annulee';
    if (fermee) {
      if (Date.parse(l.majLe) < Date.parse(limite)) await db.remove('tachesPubliees', cle);
      continue;
    }
    // Ouverte pour un autre destinataire, ou objet disparu : la ligne de ce destinataire s'efface.
    const issue = ouvertesIds.has(l.tacheId) ? null : issueTache(d, l.tacheId);
    if (!issue) { await db.remove('tachesPubliees', cle); continue; }
    await db.update('tachesPubliees', cle, {
      etat: issue.etat, resultat: l.nature === 'approbation' && issue.etat === 'faite' ? issue.resultat : null, actions: ['ouvrir'], majLe: maintenant,
    });
  }
  return gardees.size;
}

const versLigne = (t: TacheCalculee): Partial<LigneTache> => ({
  personneId: t.personneId, pourLeCompteDe: t.pourLeCompteDe, nature: t.nature, type: t.type, typeLibelle: t.typeLibelle, typeLibelleEn: t.typeLibelleEn,
  objetRef: t.objetRef, titre: t.titre, etat: t.etat, resultat: null, echeance: t.echeance, priorite: t.priorite, actions: t.actions,
  decisionADistance: t.decisionADistance, sensible: t.sensible, projet: t.projet, site: t.site, filiale: t.filiale, lien: t.lien, version: t.version,
});

/** Tâche de fond : projection réécrite au démarrage puis tous les quarts d'heure (une transaction par passage). */
export async function planifierTaches(db: Db, intervalle = 15 * 60_000): Promise<() => void> {
  const passer = async () => {
    try {
      await db.tx(async () => await projeterTaches(db));
    } catch (err) {
      console.error('Tâches publiées :', err);
    }
  };
  await passer();
  const timer = setInterval(passer, intervalle);
  timer.unref();
  return () => clearInterval(timer);
}
