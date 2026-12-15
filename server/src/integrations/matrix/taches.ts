// Tâches et approbations de toute la suite (Norma 2.4, contrat norma/contrats/taches-v1.md § 4 ; COQUE.md § 2 bis) pour
// « Mes tâches », « Mes approbations » et les pastilles du tronc commun des menus :
// - les tâches de Cursus de la personne connectée, lues dans sa propre projection `tachesPubliees` (server/src/taches-publiees.ts)
//   par le compte : toujours montrées, même quand Matrix est illisible (vue « Cet outil ») ;
// - celles des autres outils, lues dans matrix.pub_taches (CURSUS_SUITE_TASKS=views, lien `lecture matrix.pub_taches`
//   accordé par Matrix) filtrées sur l'identifiant Clavis de la personne (`comptes.oid` = personne_id, et
//   `pour_le_compte_de` pour ses suppléances), avec matrix.pub_taches_sources pour le bandeau « source indisponible » ;
//   en simulation (démonstration), des lignes fictives des autres outils datées du jour métier.
// Jamais d'exception : une vue illisible donne le bandeau « Matrix : source indisponible ». Chaque tâche n'est comptée
// qu'une fois (`dedupe`) ; une ligne de Cursus lue dans Matrix cède la place à celle de la projection, plus fraîche.
// Phase 1 : aucune décision depuis cet écran ; chaque ligne s'ouvre dans son outil (lien profond `lien`).
import { addDays, dedupe, PUB_TACHES_COLUMNS, rowProblems, type TaskRow } from '../../../../norma/charte/ds/task-rules.ts';
import { personneDe } from '../../../../shared/rules/taches-publiees.ts';
import type { ModeTachesSuite } from '../../config.ts';
import type { Db } from '../../db.ts';

export const VUES_TACHES_SUITE = { taches: 'matrix.pub_taches', sources: 'matrix.pub_taches_sources' } as const;

/** Tâches de la personne, et outils dont la publication n'a pas pu être lue. */
export interface TachesSuite {
  lignes: TaskRow[];
  /** Outils dont la publication est illisible (bandeau « source indisponible »). */
  indisponibles: string[];
  /** Les lignes des autres outils sont celles de la simulation (démonstration). */
  simulees: boolean;
}

/** Lecture brute d'une requête (injectée par les tests) ; par défaut `db.query`. */
export type Lire = (sql: string, params: readonly string[]) => Promise<Record<string, unknown>[]>;

const instant = (v: unknown) => (v instanceof Date ? v.toISOString() : typeof v === 'string' ? v : null);
const jour = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' ? v.slice(0, 10) : null);
const tableau = (v: unknown): unknown[] => {
  if (Array.isArray(v)) return v;
  if (typeof v !== 'string') return [];
  try {
    const p: unknown = JSON.parse(v);
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
};

/** Ligne de matrix.pub_taches telle que la lisent les composants de la charte ; null quand elle sort du contrat. */
export function ligneTache(r: Record<string, unknown>): TaskRow | null {
  const ligne = {
    ...r,
    echeance: jour(r.echeance),
    cree_le: instant(r.cree_le) ?? undefined,
    maj_le: instant(r.maj_le) ?? '',
    personne_id: r.personne_id == null ? '' : String(r.personne_id),
    pour_le_compte_de: r.pour_le_compte_de == null ? null : String(r.pour_le_compte_de),
    actions: tableau(r.actions),
    decision_a_distance: r.decision_a_distance === true || r.decision_a_distance === 1,
    sensible: r.sensible === true || r.sensible === 1,
    version: r.version == null ? '' : String(r.version),
  } as unknown as TaskRow;
  return rowProblems(ligne).length ? null : ligne;
}

/** Personne fictive de la simulation (jamais une vraie personne). */
const PERSONNE_DEMO = '00000000-0000-4000-8000-000000000001';

/** Lignes fictives des autres outils (simulation), datées du jour métier `today` ; jamais une vraie personne ni un vrai projet. */
export function tachesSimulees(today: string, maintenant = new Date()): TaskRow[] {
  const a = maintenant.toISOString();
  const base = { personne_id: PERSONNE_DEMO, pour_le_compte_de: null, resultat: null, sensible: false, decision_a_distance: false, site: null, filiale: null, projet: null, cree_le: a, maj_le: a } as const;
  return [
    { ...base, outil: 'keystone', tache_id: 'activity:HLT-026-SITE-03', nature: 'tache', type: 'activity', type_libelle: 'Activité du planning', type_libelle_en: 'Planning activity', objet_ref: 'HLT-026', titre: 'Préparer l’accueil sécurité de l’équipe de montage', etat: 'en_cours', echeance: addDays(today, 2), priorite: 'haute', actions: ['ouvrir', 'commenter'], projet: 'HLT-026', lien: 'https://keystone.example/projects/HLT-026/schedule', version: '3' },
    { ...base, outil: 'codex', tache_id: 'step:PRO-RH-0004-C-1', nature: 'approbation', type: 'circuit_step', type_libelle: 'Étape de circuit', type_libelle_en: 'Approval step', objet_ref: 'PRO-RH-0004', titre: 'Procédure d’accueil des nouveaux arrivants, révision C — vérification', etat: 'a_faire', echeance: addDays(today, 1), priorite: 'normale', actions: ['ouvrir', 'approuver', 'refuser'], lien: 'https://codex.example/documents/PRO-RH-0004', version: '5' },
    { ...base, outil: 'vigie', tache_id: 'action:AC-260212', nature: 'tache', type: 'action', type_libelle: 'Action QSE', type_libelle_en: 'QHSE action', objet_ref: 'AC-260212', titre: 'Mettre à jour la liste des secouristes de l’atelier', etat: 'a_faire', echeance: addDays(today, -3), priorite: 'normale', actions: ['ouvrir'], lien: 'https://vigie.example/actions?sel=AC-260212', version: '2' },
    { ...base, outil: 'vigie', tache_id: 'causerie:CS-014', nature: 'tache', type: 'safety_talk', type_libelle: 'Feuille d’émargement à signer', type_libelle_en: 'Attendance sheet to sign', objet_ref: 'CS-014', titre: 'Causerie sécurité : port des protections auditives', etat: 'faite', echeance: addDays(today, -6), priorite: 'normale', actions: ['ouvrir'], lien: 'https://vigie.example/signaler/mon-espace#causeries', version: '1' },
    { ...base, outil: 'arche', tache_id: 'step:CPX-APM-2026-03:G2-2', nature: 'approbation', type: 'circuit_step', type_libelle: 'Étape de circuit', type_libelle_en: 'Circuit step', objet_ref: 'CPX-APM-2026-03', titre: 'Passage G2 — avis ressources humaines', etat: 'a_faire', echeance: addDays(today, 8), priorite: 'normale', actions: ['ouvrir', 'approuver', 'refuser'], lien: 'https://arche.example/capex/CPX-APM-2026-03', version: '4' },
  ];
}

/**
 * Tâches des autres outils pour la personne (`personneId` : identifiant Clavis du compte, null pour un compte jamais connecté
 * par Clavis). Jamais d'exception : une vue illisible donne `indisponibles: ['matrix']`.
 */
export async function lireTachesSuite(db: Db, o: { mode: ModeTachesSuite; personneId: string | null; today: string; lire?: Lire }): Promise<TachesSuite> {
  if (o.mode === 'off') return { lignes: [], indisponibles: [], simulees: false };
  if (o.mode === 'simulation') return { lignes: dedupe(tachesSimulees(o.today)), indisponibles: [], simulees: true };
  if (!o.personneId) return { lignes: [], indisponibles: [], simulees: false };
  const lire: Lire = o.lire ?? (async (sql, params) => {
    if (db.moteur !== 'pg') throw new Error('matrix.pub_taches se lit sur le serveur PostgreSQL commun');
    return await db.query<Record<string, unknown>>(sql, params);
  });
  try {
    const brutes = await lire(`SELECT ${PUB_TACHES_COLUMNS.join(', ')} FROM ${VUES_TACHES_SUITE.taches} WHERE personne_id::text = ? OR pour_le_compte_de::text = ?`,
      [o.personneId, o.personneId]);
    const lignes = dedupe(brutes.map(ligneTache).filter((x): x is TaskRow => !!x));
    let indisponibles: string[] = [];
    try {
      indisponibles = (await lire(`SELECT outil FROM ${VUES_TACHES_SUITE.sources} WHERE etat <> 'ok' ORDER BY outil`, [])).map(x => String(x.outil));
    } catch {
      indisponibles = [];
    }
    return { lignes, indisponibles, simulees: false };
  } catch (err) {
    console.warn(`matrix.pub_taches illisible (tâches des autres outils non affichées) : ${err instanceof Error ? err.message : err}`);
    return { lignes: [], indisponibles: ['matrix'], simulees: false };
  }
}

interface LigneProjection {
  tacheId: string; personneId: string | null; pourLeCompteDe: string | null; nature: TaskRow['nature']; type: string; typeLibelle: string;
  typeLibelleEn: string | null; objetRef: string | null; titre: string; etat: TaskRow['etat']; resultat: TaskRow['resultat'] | null;
  echeance: string | null; priorite: TaskRow['priorite']; actions: TaskRow['actions'] | string; decisionADistance: boolean; sensible: boolean;
  projet: string | null; site: string | null; filiale: string | null; lien: string; version: string; creeLe: string; majLe: string;
}

/** Tâches de Cursus du compte, lues dans sa projection (`tachesPubliees`), sous la forme des lignes de matrix.pub_taches. */
export async function tachesPropres(db: Db, compte: { id: number; oid: string | null }): Promise<TaskRow[]> {
  const personne = personneDe(compte) ?? `compte:${compte.id}`;
  return (await db.where<LigneProjection>('tachesPubliees', 'compteId', compte.id)).map((r): TaskRow => ({
    outil: 'cursus', tache_id: r.tacheId, nature: r.nature, type: r.type, type_libelle: r.typeLibelle, type_libelle_en: r.typeLibelleEn,
    objet_ref: r.objetRef, titre: r.titre, personne_id: r.personneId ?? personne, pour_le_compte_de: r.pourLeCompteDe, etat: r.etat,
    resultat: r.resultat ?? null, echeance: r.echeance, priorite: r.priorite, actions: tableau(r.actions) as TaskRow['actions'],
    decision_a_distance: !!r.decisionADistance, sensible: !!r.sensible, projet: r.projet, site: r.site, filiale: r.filiale, lien: r.lien,
    version: r.version, cree_le: r.creeLe, maj_le: r.majLe,
  }));
}

/** Toutes les tâches de la personne : celles de Cursus (projection) et celles de la suite, chacune une fois. */
export async function toutesTaches(db: Db, o: { mode: ModeTachesSuite; compte: { id: number; oid: string | null }; today: string; lire?: Lire }): Promise<TachesSuite> {
  const [suite, propres] = await Promise.all([
    lireTachesSuite(db, { mode: o.mode, personneId: personneDe(o.compte), today: o.today, lire: o.lire }),
    tachesPropres(db, o.compte),
  ]);
  const ids = new Set(propres.map(r => r.tache_id));
  return { ...suite, lignes: dedupe([...suite.lignes.filter(r => r.outil !== 'cursus' || !ids.has(r.tache_id)), ...propres]) };
}
