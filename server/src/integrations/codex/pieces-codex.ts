// lot 16 — versement des pièces justificatives dans Codex (décision du propriétaire du 10 novembre 2026 : tous les
// documents de la suite sont stockés dans Codex ; demande docs/demandes/codex-lot16-documents.md, livrée par Codex le
// 26/11/2026, Codex#38 ; CU-037). Réglage « Stockage des pièces » = « Codex » :
// - une pièce envoyée attend dans le dossier local (chiffrée, comme avant) d'être jointe à son objet ; jointe, elle est
//   versée dans Codex par le passage horaire des pièces (et au démarrage) : dépôt avec sa catégorie (`category`), le
//   matricule de la personne (`subjectMatricule`), sa fin de conservation quand Cursus la connaît (`expiresAt`) et son
//   empreinte, puis nom stocké `ged:<identifiant Codex>` et fichier local effacé. Les pièces déjà dans le dossier local
//   sont reprises de la même façon (reprise du lot 16, docs/ARCHITECTURE.md) ;
// - une pièce versée se relit et se détruit par l'API de Codex (server/src/integrations/codex/ged.ts) ;
// - une pièce sans personne (dossier OPCO) est versée sans matricule, catégorie `opco` (réponse du propriétaire à la
//   question CU-037-Q1 du 30/11/2026, décision D-34 de Codex) ; les pièces OPCO déjà gardées dans le dossier local quand
//   ce versement s'ouvre (`piecesOpcoCodex.depuis`, posé au premier passage) attendent la reprise lancée par l'exploitant
//   (`npm run pieces:reprise-opco`, jamais sur des données réelles sans le propriétaire) ;
// - le réglage n'est accepté que si Codex est raccordé (CODEX_URL et CODEX_CURSUS_TOKEN, ou Codex simulé) et si chaque
//   catégorie de Cursus figure dans son registre (`codex.pub_types_document`, lien de lecture demandé à Matrix).
// Une pièce n'est jamais versée deux fois : la `sourceRef` `cursus:piece/<id>` rend le dépôt rejouable chez Codex.
import { matricule, plural } from '../../../../shared/format.ts';
import { CATEGORIES_SANS_PERSONNE, categorieDePiece, categoriesManquantes, estMatriculeCodex, OBJETS_REPRISE_MANUELLE, REGISTRE_CODEX_ATTENDU, sourceRefPiece, sujetDossier, titrePiece, type TypeCodexLu } from '../../../../shared/rules/pieces-codex.ts';
import type { DemandeCollab } from '../../../../shared/types.ts';
import { refusPiecesLocales } from '../../config.ts';
import type { Db } from '../../db.ts';
import { type ClientCodex, clientCodex, CodexIndisponible, CodexRefus, simulationCodex } from './codex-documents.ts';
import { estFichierGed, GED_NON_RACCORDEE, nomGed } from './ged.ts';
import { log } from '../../logs.ts';
import { depotLocal, empreinte, type PieceEnregistree, stockagePieces } from '../../pieces.ts';

const VUE_TYPES = 'codex.pub_types_document';

/** Types du registre de Codex, lus dans sa vue `pub_` ; null si la vue est absente ou non accordée (lien de Matrix). */
export async function lireTypesCodex(db: Db): Promise<TypeCodexLu[] | null> {
  if (db.moteur !== 'pg') return null;
  // CASE : has_table_privilege échoue sur une vue absente (pas de court-circuit garanti d'un AND).
  const ok = (await db.one(`SELECT CASE WHEN to_regclass(CAST(? AS text)) IS NULL THEN FALSE
    ELSE has_table_privilege(current_user, to_regclass(CAST(? AS text)), 'SELECT') END AS ok`, [VUE_TYPES, VUE_TYPES])) as { ok: boolean } | undefined;
  if (!ok?.ok) return null;
  const lignes = (await db.query(`SELECT code, subtypes FROM ${VUE_TYPES}`)) as { code: string; subtypes: unknown }[];
  return lignes.map(l => ({ code: l.code, subtypes: Array.isArray(l.subtypes) ? l.subtypes as TypeCodexLu['subtypes'] : typeof l.subtypes === 'string' ? JSON.parse(l.subtypes) : [] }));
}

/**
 * Refus du stockage dans Codex, ou null s'il peut être choisi : raccordement configuré, dossier local chiffré (les pièces y
 * attendent leur versement), catégories présentes dans le registre de Codex.
 */
export async function refusCodex(db: Db, o: { client?: ClientCodex | null; types?: readonly TypeCodexLu[] | null } = {}): Promise<string | null> {
  const client = o.client === undefined ? clientCodex() : o.client;
  if (!client) return GED_NON_RACCORDEE;
  const local = refusPiecesLocales();
  if (local) return local;
  // Codex simulé : son registre est celui que Codex publie pour Cursus.
  const types = o.types === undefined ? (simulationCodex() ? REGISTRE_CODEX_ATTENDU : await lireTypesCodex(db)) : o.types;
  if (!types) return `Registre des types de Codex illisible (${VUE_TYPES}) : lien de lecture de cursus_app à accorder par Matrix (demande du lot 16), sur le serveur PostgreSQL commun.`;
  const manquantes = categoriesManquantes(types);
  if (manquantes.length) return `Catégories absentes du registre de Codex : ${manquantes.join(', ')} (demande du lot 16 à Codex). Aucune pièce n’est versée avant leur création.`;
  return null;
}

export interface BilanVersement { versees: number; enEchec: number; restantes: number }

/** Pièces versées par passage au plus (le reste au passage suivant : une reprise ne tient jamais la tâche longtemps). */
const PAR_PASSAGE = 50;

/** Matricule publié de la personne d'une pièce : I…/E… d'une personne sur site extérieure, sinon le matricule Cursus. */
async function matriculeDe(db: Db, empId: number | null): Promise<string | null> {
  if (empId == null) return null;
  const e = await db.get<{ exterieur?: boolean | null; matriculeSite?: string | null }>('employes', empId);
  return e?.exterieur && e.matriculeSite ? e.matriculeSite : matricule(empId);
}

/** Réglage interne (jamais dans Paramètres) : ouverture du versement des pièces OPCO et reprise de celles d'avant. */
export const REGLAGE_OPCO = 'piecesOpcoCodex';

export interface OuvertureOpco {
  /** Instant où le versement des pièces OPCO s'est ouvert : celles déposées avant attendent la reprise. */
  depuis: string;
  /** Reprise des pièces OPCO d'avant lancée par l'exploitant (instant), ou null. */
  reprise: string | null;
  reprisePar?: string | null;
}

/** Ouverture du versement des pièces OPCO ; posée au premier appel (premier passage du versement après la mise à jour). */
export async function ouvertureOpco(db: Db): Promise<OuvertureOpco> {
  const r = await db.getSetting<Partial<OuvertureOpco>>(REGLAGE_OPCO, {});
  if (r.depuis) return { depuis: r.depuis, reprise: r.reprise ?? null, reprisePar: r.reprisePar ?? null };
  const o: OuvertureOpco = { depuis: new Date().toISOString(), reprise: null, reprisePar: null };
  await db.setSetting(REGLAGE_OPCO, o);
  return o;
}

const LOCALES = `objet IS NOT NULL AND retiree_le IS NULL AND fichier IS NOT NULL AND fichier NOT LIKE 'ged:%'`;
const REPRISE = [...OBJETS_REPRISE_MANUELLE].map(o => `'${o}'`).join(', ');

/** Pièces à verser : toutes les pièces jointes gardées en local, hors pièces OPCO d'avant l'ouverture sans reprise. */
const aVerser = (o: OuvertureOpco): { where: string; params: string[] } => o.reprise
  ? { where: LOCALES, params: [] }
  : { where: `${LOCALES} AND (objet NOT IN (${REPRISE}) OR depose_le >= ?)`, params: [o.depuis] };

/** Pièces OPCO d'avant l'ouverture du versement, encore dans le dossier local et en attente de la reprise. */
export async function piecesOpcoAReprendre(db: Db): Promise<number> {
  const o = await ouvertureOpco(db);
  if (o.reprise) return 0;
  return Number(((await db.one(`SELECT COUNT(*) AS n FROM pieces WHERE ${LOCALES} AND objet IN (${REPRISE}) AND depose_le < ?`, [o.depuis])) as { n: number }).n);
}

export interface BilanRepriseOpco { aReprendre: number; lancee: boolean; dejaLancee: string | null }

/**
 * Reprise des pièces OPCO d'avant l'ouverture (étape d'exploitation, `npm run pieces:reprise-opco`, jamais sur des
 * données réelles sans le propriétaire) : sans `appliquer`, le compte seulement ; avec, la reprise est notée et le passage
 * horaire des pièces les verse ensuite, 50 à la fois, avec les mêmes contrôles (empreinte, refus gardés en local).
 */
export async function repriseOpco(db: Db, o: { appliquer: boolean; auteur: string }): Promise<BilanRepriseOpco> {
  const ouverture = await ouvertureOpco(db);
  if (ouverture.reprise) return { aReprendre: 0, lancee: false, dejaLancee: ouverture.reprise };
  const aReprendre = await piecesOpcoAReprendre(db);
  if (!o.appliquer) return { aReprendre, lancee: false, dejaLancee: null };
  await db.setSetting(REGLAGE_OPCO, { ...ouverture, reprise: new Date().toISOString(), reprisePar: o.auteur });
  log.info(`Reprise des pièces OPCO lancée par ${o.auteur} : ${plural(aReprendre, 'pièce à verser dans Codex', 'pièces à verser dans Codex')}`);
  return { aReprendre, lancee: true, dejaLancee: null };
}

/** Bilan de la commande de reprise (une ligne). */
export function bilanRepriseOpcoTexte(b: BilanRepriseOpco, appliquer: boolean): string {
  if (b.dejaLancee) return `Reprise des pièces OPCO déjà lancée le ${b.dejaLancee} : rien à faire.`;
  const n = plural(b.aReprendre, 'pièce OPCO du dossier local', 'pièces OPCO du dossier local');
  if (!appliquer) return `Aperçu, rien n’a été écrit : ${n} à verser dans Codex. Relancez avec --appliquer, avec l’accord du propriétaire.`;
  return `Reprise lancée : ${n} à verser dans Codex par le passage horaire des pièces (50 à la fois, bilan dans les journaux du serveur).`;
}

/**
 * Verse dans Codex les pièces jointes encore gardées dans le dossier local (nouvelles et reprise). Une pièce dont le
 * fichier local manque ou n'a plus son empreinte n'est pas versée (contrôle d'intégrité) ; un refus définitif de Codex
 * la laisse en local, signalée dans les journaux du serveur ; Codex injoignable : arrêt, nouvel essai au passage suivant.
 */
export async function verserPieces(db: Db, client: ClientCodex, o: { limite?: number } = {}): Promise<BilanVersement> {
  const limite = o.limite ?? PAR_PASSAGE;
  const a = aVerser(await ouvertureOpco(db));
  const lignes = (await db.query(`SELECT id FROM pieces WHERE ${a.where} ORDER BY id LIMIT ${Number(limite)}`, a.params)) as { id: number }[];
  const local = depotLocal(db);
  let versees = 0, enEchec = 0;
  for (const { id } of lignes) {
    const p = await db.get<PieceEnregistree>('pieces', id);
    if (!p?.fichier || estFichierGed(p.fichier) || !p.objet || p.objetId == null || p.retireeLe) continue;
    let octets: Buffer | null;
    try { octets = await local.lire(p.fichier); } catch { octets = null; }
    if (!octets || (p.empreinte && empreinte(octets) !== p.empreinte)) {
      enEchec++;
      log.avertissement(`Pièce justificative n° ${id} : fichier local absent, illisible ou altéré, non versée dans Codex (contrôle d’intégrité)`);
      continue;
    }
    const kind = p.objet === 'declaration' ? (await db.get<DemandeCollab>('demandesCollab', p.objetId))?.declaration?.kind : null;
    const categorie = categorieDePiece(p.objet, { kind });
    // Pièce sans personne (dossier OPCO) : aucun matricule envoyé, le titre désigne le dossier de Cursus.
    const sansPersonne = !!categorie && CATEGORIES_SANS_PERSONNE.has(categorie);
    const mat = sansPersonne ? null : await matriculeDe(db, p.empId);
    if (!categorie || (!sansPersonne && (!mat || !estMatriculeCodex(mat)))) {
      enEchec++;
      log.avertissement(`Pièce justificative n° ${id} : ${categorie ? 'matricule de la personne absent ou refusé par Codex' : 'catégorie de Codex inconnue (document déclaré)'}, gardée dans le dossier local`);
      continue;
    }
    let docId: string;
    try {
      ({ id: docId } = await client.deposer(octets, p.type, p.nom, {
        sourceRef: sourceRefPiece(id), title: titrePiece(categorie, { sujet: mat ?? sujetDossier(p.objetId), deposeLe: p.deposeLe }),
        category: categorie, subjectMatricule: mat, expiresAt: p.conserverJusquau ?? null, sha256: empreinte(octets),
      }));
    } catch (err) {
      if (err instanceof CodexIndisponible) { log.avertissement(`Versement des pièces dans Codex interrompu : ${err.message}`); break; }
      if (!(err instanceof CodexRefus)) throw err;
      enEchec++;
      log.avertissement(`Pièce justificative n° ${id} : ${err.message}, gardée dans le dossier local`);
      continue;
    }
    const fichierLocal = p.fichier;
    // Nom stocké remplacé seulement s'il n'a pas changé entre-temps ; une pièce retirée pendant le dépôt passe à Codex
    // quand même, et le nettoyage l'y détruit avec son motif.
    const fait = await db.tx(async () => {
      const q = await db.get<PieceEnregistree>('pieces', id);
      if (q?.fichier !== fichierLocal) return false;
      await db.update<PieceEnregistree>('pieces', id, { fichier: nomGed(docId), chiffree: false });
      return true;
    });
    if (fait) {
      versees++;
      await local.supprimer(fichierLocal).catch(() => { /* repris par le nettoyage des fichiers sans pièce */ });
    }
  }
  const restantes = Number(((await db.one(`SELECT COUNT(*) AS n FROM pieces WHERE ${a.where}`, a.params)) as { n: number }).n);
  return { versees, enEchec, restantes };
}

export const bilanVersement = (b: BilanVersement) => [
  b.versees && plural(b.versees, 'pièce versée dans Codex', 'pièces versées dans Codex'),
  b.enEchec && plural(b.enEchec, 'pièce non versée', 'pièces non versées'),
  b.restantes && plural(b.restantes, 'pièce reste à verser', 'pièces restent à verser'),
].filter(Boolean).join(' · ');

/** Passage du versement (tâche horaire des pièces) : rien si le stockage n'est pas Codex ou si Codex n'est pas raccordé. */
export async function verserSiCodex(db: Db, client: ClientCodex | null = clientCodex()): Promise<BilanVersement | null> {
  if ((await stockagePieces(db)) !== 'ged') return null;
  if (!client) { log.avertissement(`Pièces justificatives : stockage « Codex » choisi, mais ${GED_NON_RACCORDEE}`); return null; }
  return await verserPieces(db, client);
}
