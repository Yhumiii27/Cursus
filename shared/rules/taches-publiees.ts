// Tâches et approbations publiées pour toute la suite (Norma 2.4, contrat norma/contrats/taches-v1.md ; décision du
// propriétaire du 27 novembre 2026, TA-1 à TA-16). Cursus ne crée ici aucune règle de routage : il reprend celles qu'il
// applique déjà à ses écrans et à ses e-mails — valideurs d'un salarié et délégation des validations (`valideursDe`,
// shared/rules/delegations-manager.ts), ce qui attend le collaborateur (`aFaireCollaborateur`, shared/rules/a-faire.ts),
// droits des profils de l'espace RH (`PROFILS_RH`) — et en tire une ligne par tâche et par compte destinataire. Le
// destinataire est un compte de Cursus ; il est publié sous son identifiant Clavis (`comptes.oid`, posé à sa connexion
// par Clavis) : un compte qui ne s'est jamais connecté par Clavis n'est pas publié (server/src/publications.ts).
// Titres neutres (contrat § 3, Norma § 5) : jamais la nature d'une absence, un motif, un montant, une note ou une donnée
// de santé ; le nom d'une personne de l'annuaire interne est permis, sauf dans l'avis 360° (jamais le nom de l'évalué
// hors de l'écran, shared/rules/a-faire.ts). Les demandes d'absence, une absence signalée, une note de frais médicaux et un
// document déclaré sont `sensible` : hors de Cursus, seul leur libellé de type s'affiche.
// Phase 1 : aucune décision depuis un autre outil (`decision_a_distance` toujours faux), lien profond vers l'écran.
import { type DroitRh, PROFILS_RH } from '../constants.ts';
import { isoWeek } from '../dates.ts';
import type { Domain } from '../domain.ts';
import type { ISODate, PerimetreDelegation, ProfilRh } from '../types.ts';
import { aFaireCollaborateur } from './a-faire.ts';
import { valideursDe } from './delegations-manager.ts';

export type NatureTache = 'tache' | 'approbation';
export type EtatTache = 'a_faire' | 'en_cours' | 'en_attente' | 'faite' | 'annulee';
export type ResultatTache = 'approuvee' | 'refusee';

/** Types publiés : code stable, libellés français et anglais, nature, sensibilité par défaut. */
export const TYPES_TACHES = {
  absence: { libelle: 'Demande d’absence', en: 'Leave request', nature: 'approbation' },
  absence_signalee: { libelle: 'Absence signalée à qualifier', en: 'Reported absence to qualify', nature: 'tache' },
  feuille: { libelle: 'Feuille de temps à valider', en: 'Timesheet to approve', nature: 'approbation' },
  feuille_a_soumettre: { libelle: 'Feuille de temps à soumettre', en: 'Timesheet to submit', nature: 'tache' },
  feuille_renvoyee: { libelle: 'Feuille de temps à reprendre', en: 'Timesheet to rework', nature: 'tache' },
  frais_validation: { libelle: 'Note de frais à valider', en: 'Expense report to approve', nature: 'approbation' },
  frais_controle: { libelle: 'Note de frais à contrôler', en: 'Expense report to check', nature: 'approbation' },
  frais_a_corriger: { libelle: 'Note de frais à corriger', en: 'Expense report to correct', nature: 'tache' },
  demande_formation: { libelle: 'Demande de formation', en: 'Training request', nature: 'approbation' },
  demande_habilitation: { libelle: 'Demande d’habilitation', en: 'Authorisation request', nature: 'approbation' },
  demande_document: { libelle: 'Document déclaré', en: 'Declared document', nature: 'approbation' },
  entretien: { libelle: 'Entretien à mener', en: 'Review to hold', nature: 'tache' },
  entretien_signature: { libelle: 'Compte rendu d’entretien à signer', en: 'Review report to sign', nature: 'tache' },
  avis360: { libelle: 'Avis 360° à donner', en: '360° feedback to give', nature: 'tache' },
  evaluation_formation: { libelle: 'Évaluation de formation', en: 'Training evaluation', nature: 'tache' },
} as const satisfies Record<string, { libelle: string; en: string; nature: NatureTache }>;
export type TypeTache = keyof typeof TYPES_TACHES;

/** Compte de Cursus, tel que la projection le lit (table `comptes`, hors de l'instantané). */
export interface CompteTache { id: number; empId: number | null; oid: string | null; profilRh: ProfilRh | null; actif: boolean }

/** Une tâche ouverte pour un compte destinataire (avant sa mise en table, server/src/taches-publiees.ts). */
export interface TacheCalculee {
  tacheId: string; compteId: number; personneId: string | null; pourLeCompteDe: string | null;
  nature: NatureTache; type: TypeTache; typeLibelle: string; typeLibelleEn: string; objetRef: string | null; titre: string;
  etat: EtatTache; echeance: ISODate | null; priorite: 'normale' | 'haute'; actions: string[]; decisionADistance: boolean;
  sensible: boolean; projet: string | null; site: string | null; filiale: string | null; lien: string; version: string;
}

/** Identifiant Clavis (uuid) d'un compte ; null si le compte n'en porte pas (connexion locale, Microsoft direct). */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const personneDe = (c: Pick<CompteTache, 'oid'> | undefined): string | null => (c?.oid && UUID.test(c.oid) ? c.oid.toLowerCase() : null);

const ACTIONS_APPROBATION = ['ouvrir', 'approuver', 'refuser'];
const ACTIONS_TACHE = ['ouvrir'];

/**
 * Tâches ouvertes de Cursus, une par compte destinataire. `d` : instantané complet (lecteur interne du service RH) ;
 * `comptes` : comptes de la base ; `base` : adresse publique de Cursus (sans chemin).
 */
export function tachesOuvertes(d: Domain, comptes: readonly CompteTache[], base: string): TacheCalculee[] {
  const ds = d.ds, ti = d.ti, s = ds.settings;
  const actifs = comptes.filter(c => c.actif);
  const parEmp = new Map<number, CompteTache[]>();
  for (const c of actifs) if (c.empId != null) parEmp.set(c.empId, [...(parEmp.get(c.empId) ?? []), c]);
  /** Comptes de l'espace RH qui portent ce droit, sans celui de la personne concernée (jamais sa propre demande). */
  const rhAvec = (droit: DroitRh, sauf: number) => actifs.filter(c => c.profilRh && PROFILS_RH[c.profilRh]?.droits.includes(droit) && c.empId !== sauf);
  const emps = new Map(ds.employes.map(e => [e.id, e]));
  const nom = (empId: number) => emps.get(empId)?.nom ?? d.personName(empId);
  const out: TacheCalculee[] = [];

  const pousser = (cs: readonly CompteTache[], t: Omit<TacheCalculee, 'compteId' | 'personneId' | 'pourLeCompteDe' | 'typeLibelle' | 'typeLibelleEn' | 'nature' | 'etat' | 'priorite' | 'actions' | 'decisionADistance' | 'filiale' | 'lien'> & { chemin: string; pour?: number | null }) => {
    const def = TYPES_TACHES[t.type];
    const { chemin, pour, ...reste } = t;
    const titulaire = pour != null ? personneDe(parEmp.get(pour)?.[0]) : null;
    for (const c of cs) {
      out.push({
        ...reste, compteId: c.id, personneId: personneDe(c), pourLeCompteDe: titulaire,
        nature: def.nature, typeLibelle: def.libelle, typeLibelleEn: def.en, etat: 'a_faire', priorite: 'normale',
        actions: def.nature === 'approbation' ? ACTIONS_APPROBATION : ACTIONS_TACHE, decisionADistance: false, filiale: null,
        lien: `${base}${chemin}`,
      });
    }
  };
  /** Valideurs d'un salarié pour un périmètre (manager, suppléant d'une délégation, service RH à défaut). */
  const aValider = (empId: number, perimetre: PerimetreDelegation, t: Parameters<typeof pousser>[1]) => {
    const e = emps.get(empId);
    if (!e) return;
    for (const v of valideursDe(ds, e, ti, perimetre)) {
      if (v.id === 0) pousser(rhAvec('rh', empId), t);
      else pousser(parEmp.get(v.id) ?? [], { ...t, pour: v.delegation?.managerId ?? null });
    }
  };
  const site = (empId: number) => emps.get(empId)?.siteCode ?? null;

  // Congés et absences : demande à décider (valideur), absence imprévue signalée à qualifier (service RH).
  for (const a of ds.absences) {
    if (a.statut === 'demandee') {
      aValider(a.empId, 'absences', { tacheId: `absence:${a.id}`, type: 'absence', objetRef: null, titre: `Demande d’absence — ${nom(a.empId)}`,
        echeance: a.du, sensible: true, projet: null, site: site(a.empId), version: a.statut, chemin: '/absences' });
    } else if (a.statut === 'signalee') {
      pousser(rhAvec('rh', a.empId), { tacheId: `absence:${a.id}`, type: 'absence_signalee', objetRef: null, titre: `Absence signalée — ${nom(a.empId)}`,
        echeance: null, sensible: true, projet: null, site: site(a.empId), version: a.statut, chemin: '/absences' });
    }
  }
  // Feuilles de temps soumises : à valider ou renvoyer.
  for (const f of ds.feuilles) {
    if (f.statut !== 'soumise') continue;
    aValider(f.empId, 'feuilles', { tacheId: `feuille:${f.id}`, type: 'feuille', objetRef: null, titre: `Feuille de temps — ${nom(f.empId)}, semaine ${isoWeek(f.week)}`,
      echeance: null, sensible: false, projet: null, site: site(f.empId), version: f.statut, chemin: `/temps?salarie=${f.empId}&semaine=${f.week}` });
  }
  // Notes de frais (module activé) : validation du manager, contrôle (service RH et comptabilité), correction demandée.
  if (s.notesFraisActives) {
    for (const n of ds.notesFrais ?? []) {
      const base = { objetRef: null, sensible: n.medicale, projet: n.projet, site: site(n.empId), version: n.statut };
      const titre = `Note de frais — ${nom(n.empId)}, ${n.periode}`;
      if (n.statut === 'soumise' && !n.medicale) aValider(n.empId, 'frais', { ...base, tacheId: `frais:${n.id}:validation`, type: 'frais_validation', titre, echeance: null, chemin: `/frais?onglet=a-valider&note=${n.id}` });
      else if (n.statut === 'validee') {
        const cs = [...new Map([...rhAvec('rh', n.empId), ...rhAvec('compta', n.empId)].map(c => [c.id, c])).values()];
        pousser(cs, { ...base, tacheId: `frais:${n.id}:controle`, type: 'frais_controle', titre, echeance: null, chemin: `/frais?onglet=a-controler&note=${n.id}` });
      } else if (n.statut === 'a_corriger') {
        pousser(parEmp.get(n.empId) ?? [], { ...base, tacheId: `frais:${n.id}:correction`, type: 'frais_a_corriger', titre: `Note de frais à corriger — ${n.periode}`, echeance: null, chemin: `/frais?note=${n.id}` });
      }
    }
  }
  // Demandes au service RH : formation et habilitation (service RH et référent HSE / formation), document (service RH).
  for (const r of ds.demandesCollab) {
    if (r.statut !== 'attente') continue;
    const type = r.type === 'formation' ? 'demande_formation' : r.type === 'habilitation' ? 'demande_habilitation' : 'demande_document';
    const objet = r.type === 'formation' ? r.f : r.type === 'habilitation' ? r.h : null;
    pousser(rhAvec(r.type === 'document' ? 'rh' : 'formations', r.empId), {
      tacheId: `demande:${r.id}`, type, objetRef: objet, titre: `${TYPES_TACHES[type].libelle} — ${nom(r.empId)}`, echeance: null,
      sensible: r.type === 'document', projet: null, site: site(r.empId), version: r.statut, chemin: '/dashboard',
    });
  }
  // Entretiens planifiés : à mener par le manager (délégation des entretiens comprise), le service RH à défaut.
  for (const x of ds.entretiens) {
    if (x.statut !== 'planifie') continue;
    aValider(x.empId, 'entretiens', { tacheId: `entretien:${x.id}`, type: 'entretien', objetRef: null, titre: `Entretien — ${nom(x.empId)}`,
      echeance: x.date, sensible: false, projet: null, site: site(x.empId), version: x.statut, chemin: '/entretiens' });
  }
  // Ce qui attend chaque salarié qui a un compte : ses comptes rendus à signer, ses feuilles, ses évaluations, ses avis 360°.
  for (const [empId, cs] of parEmp) {
    if (!emps.has(empId)) continue;
    const af = aFaireCollaborateur(d, empId);
    for (const x of af.comptesRendus) {
      pousser(cs, { tacheId: `entretien:${x.id}:signature`, type: 'entretien_signature', objetRef: null, titre: 'Compte rendu d’entretien à signer',
        echeance: null, sensible: false, projet: null, site: site(empId), version: x.statut, chemin: '/entretiens' });
    }
    for (const f of af.feuilles) {
      const type = f.etat === 'renvoyee' ? 'feuille_renvoyee' : 'feuille_a_soumettre';
      pousser(cs, { tacheId: `feuille:${empId}:${f.week}:${f.etat}`, type, objetRef: null, titre: `${TYPES_TACHES[type].libelle} — semaine ${isoWeek(f.week)}`,
        echeance: null, sensible: false, projet: null, site: site(empId), version: f.etat, chemin: `/temps?semaine=${f.week}` });
    }
    for (const v of af.evaluations) {
      pousser(cs, { tacheId: `evaluation:${v.cible.cle}:${v.type}`, type: 'evaluation_formation', objetRef: v.cible.formation, titre: `Évaluation de formation — ${v.cible.intitule}`,
        echeance: null, sensible: false, projet: null, site: site(empId), version: v.type, chemin: '/portail' });
    }
    for (const a of af.avis360) {
      pousser(cs, { tacheId: `avis360:${a.id}`, type: 'avis360', objetRef: null, titre: TYPES_TACHES.avis360.libelle,
        echeance: a.echeance, sensible: false, projet: null, site: null, version: a.statut, chemin: '/avis' });
    }
  }
  return out;
}

/**
 * Issue d'une tâche qui n'est plus ouverte pour personne, d'après l'objet qu'elle désignait : approbation décidée
 * (approuvée, refusée), demande retirée ou annulée, ou simplement faite. Null : l'objet attend encore au même point (la
 * tâche a seulement changé de destinataire : la ligne de l'ancien s'efface) ou n'existe plus.
 */
export function issueTache(d: Domain, tacheId: string): { etat: 'faite' | 'annulee'; resultat: ResultatTache | null } | null {
  const [genre, id, suite] = tacheId.split(':');
  const n = Number(id), ds = d.ds;
  const fait = { etat: 'faite' as const, resultat: null };
  switch (genre) {
    case 'absence': {
      const a = ds.absences.find(x => x.id === n);
      if (!a) return null;
      if (a.statut === 'demandee' || a.statut === 'signalee') return null;
      return a.statut === 'validee' ? { etat: 'faite', resultat: 'approuvee' } : a.statut === 'refusee' ? { etat: 'faite', resultat: 'refusee' }
        : { etat: 'annulee', resultat: null };
    }
    case 'feuille': {
      if (suite) return fait;
      const f = ds.feuilles.find(x => x.id === n);
      if (!f || f.statut === 'soumise') return null;
      return f.statut === 'validee' ? { etat: 'faite', resultat: 'approuvee' } : f.statut === 'rejetee' ? { etat: 'faite', resultat: 'refusee' } : fait;
    }
    case 'frais': {
      const x = (ds.notesFrais ?? []).find(y => y.id === n);
      if (!x) return null;
      if (x.statut === 'annulee') return { etat: 'annulee', resultat: null };
      // Toujours au même point : la tâche attend encore (elle a seulement changé de destinataire).
      if (x.statut === ({ validation: 'soumise', controle: 'validee', correction: 'a_corriger' } as Record<string, string>)[suite]) return null;
      if (suite === 'correction') return fait;
      return x.statut === 'a_corriger' ? { etat: 'faite', resultat: 'refusee' } : { etat: 'faite', resultat: 'approuvee' };
    }
    case 'demande': {
      const r = ds.demandesCollab.find(x => x.id === n);
      if (!r || r.statut === 'attente') return null;
      return r.statut === 'acceptee' ? { etat: 'faite', resultat: 'approuvee' } : r.statut === 'refusee' ? { etat: 'faite', resultat: 'refusee' }
        : { etat: 'annulee', resultat: null };
    }
    case 'entretien': {
      const x = ds.entretiens.find(y => y.id === n);
      if (!x) return { etat: 'annulee', resultat: null };
      return x.statut === 'planifie' && !suite ? null : fait;
    }
    default:
      return fait;
  }
}
