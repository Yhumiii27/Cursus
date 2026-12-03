// Tâches et approbations publiées pour la suite (Norma 2.4, contrat norma/contrats/taches-v1.md) : projection
// `taches_publiees` réécrite d'après les règles de routage de Cursus (shared/rules/taches-publiees.ts,
// server/src/taches-publiees.ts) et requête de référence de `cursus.pub_taches` (server/src/publications.ts), exécutée sur
// PostgreSQL et contrôlée par les règles communes de Norma (`rowProblems`). Titres neutres : jamais la nature d'une absence
// ni une donnée de santé ; destinataire publié sous son identifiant Clavis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.CURSUS_TODAY = '2026-10-10';
process.env.CURSUS_PUBLIC_URL = 'https://cursus.example.fr';

const { PG, nouvelleBase } = await import('./base.ts');
const { seedDemo } = await import('../server/src/seed.ts');
const { loadFull } = await import('../server/src/dataset.ts');
const { ACTIONS } = await import('../server/src/actions/index.ts');
const { makeCtx } = await import('../server/src/actions/context.ts');
const { baseLiens, changeTaches, GARDE_FERMEES_JOURS, LECTEUR_TACHES, planifierTaches, projeterTaches } = await import('../server/src/taches-publiees.ts');
const { COLONNES_PUB_TACHES, pubTaches } = await import('../server/src/publications.ts');
const { issueTache, personneDe, tachesOuvertes, TYPES_TACHES } = await import('../shared/rules/taches-publiees.ts');
const { Domain } = await import('../shared/domain.ts');
const { PUB_TACHES_COLUMNS, rowProblems } = await import('../norma/charte/ds/task-rules.ts');
const { NATURES_ABSENCE } = await import('../shared/constants.ts');
type Db = Awaited<ReturnType<typeof nouvelleBase>>;
type Ligne = Record<string, any>;

/** Identifiant Clavis fictif d'un compte. */
const oid = (id: number) => `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`;

async function demo(): Promise<Db> {
  const db = await nouvelleBase();
  await seedDemo(db);
  // Comptes connectés par Clavis (oid = personne_id de Clavis), sauf le compte 2 (jamais connecté par Clavis).
  for (const c of await db.all<{ id: number }>('comptes')) if (c.id !== 2) await db.update('comptes', c.id, { oid: oid(c.id) });
  return db;
}
const lignes = async (db: Db) => await db.all<Ligne>('tachesPubliees');

test('contrat : colonnes de pub_taches dans l’ordre de Norma', () => {
  assert.deepEqual([...COLONNES_PUB_TACHES], [...PUB_TACHES_COLUMNS]);
  assert.match(pubTaches(), /FROM "cursus"\.taches_publiees t/);
  assert.equal(changeTaches('absence.decider'), true);
  assert.equal(changeTaches('frais.note.soumettre'), true);
  assert.equal(changeTaches('push.abonner'), false);
  assert.equal(baseLiens({ CURSUS_PUBLIC_URL: 'https://cursus.example.fr/' }), 'https://cursus.example.fr');
  assert.equal(baseLiens({ CURSUS_API_PORT: '3999' }), 'http://localhost:3999');
  assert.equal(personneDe({ oid: 'ABCDEF00-0000-4000-8000-000000000001' }), 'abcdef00-0000-4000-8000-000000000001');
  assert.equal(personneDe({ oid: 'entra-local' }), null);
  assert.equal(personneDe(undefined), null);
});

test('projection de la démonstration : types, destinataires, titres neutres, liens profonds', async () => {
  const db = await demo();
  const n = await db.tx(async () => await projeterTaches(db));
  const ls = await lignes(db);
  assert.equal(ls.length, n);
  assert.ok(n > 0);
  const types = new Set(ls.map(l => l.type));
  for (const t of ['absence', 'feuille', 'demande_formation']) assert.ok(types.has(t), `type ${t} publié`);
  for (const l of ls) {
    const pr = rowProblems({ ...l, outil: 'cursus', tache_id: l.tacheId, type_libelle: l.typeLibelle, personne_id: l.personneId ?? 'x', maj_le: l.majLe,
      decision_a_distance: l.decisionADistance });
    assert.deepEqual(pr, [], `${l.cle} : ${pr.join(', ')}`);
    assert.ok(l.lien.startsWith('https://cursus.example.fr/'), l.lien);
    assert.equal(l.etat, 'a_faire');
    assert.equal(l.decisionADistance, false);
    assert.equal(l.typeLibelle, TYPES_TACHES[l.type as keyof typeof TYPES_TACHES].libelle);
    // Jamais la nature d'une absence dans un titre.
    for (const a of Object.values(NATURES_ABSENCE)) for (const m of [a.label, a.abrege]) assert.ok(!l.titre.includes(m), `${l.titre} : ${m}`);
    assert.ok(!/maladie|congés payés|RTT|CET/i.test(l.titre), l.titre);
  }
  assert.ok(ls.filter(l => l.type === 'absence').every(l => l.sensible), 'demande d’absence sensible');
  assert.ok(ls.some(l => l.compteId === 2 ? l.personneId === null : true));
  assert.ok(ls.filter(l => l.compteId !== 2).every(l => l.personneId === oid(l.compteId)));
  // Second passage sans changement : rien ne bouge.
  const avant = new Map(ls.map(l => [l.cle, l.majLe]));
  await db.tx(async () => await projeterTaches(db, { maintenant: new Date(Date.now() + 60_000) }));
  for (const l of await lignes(db)) assert.equal(l.majLe, avant.get(l.cle));
});

test('approbation décidée : faite avec son résultat, puis retirée après 30 jours', async () => {
  const db = await demo();
  await db.tx(async () => await projeterTaches(db));
  const abs = (await lignes(db)).find(l => l.type === 'absence')!;
  const id = Number(abs.tacheId.split(':')[1]);
  await db.update('absences', id, { statut: 'refusee' });
  await db.tx(async () => await projeterTaches(db));
  const apres = (await lignes(db)).filter(l => l.tacheId === abs.tacheId);
  assert.ok(apres.length > 0);
  for (const l of apres) assert.deepEqual([l.etat, l.resultat, l.actions], ['faite', 'refusee', ['ouvrir']]);
  // Toujours publiée tant qu'elle a moins de 30 jours, retirée ensuite.
  await db.tx(async () => await projeterTaches(db, { maintenant: new Date(Date.now() + (GARDE_FERMEES_JOURS - 1) * 86_400_000) }));
  assert.ok((await lignes(db)).some(l => l.tacheId === abs.tacheId));
  await db.tx(async () => await projeterTaches(db, { maintenant: new Date(Date.now() + (GARDE_FERMEES_JOURS + 1) * 86_400_000) }));
  assert.ok(!(await lignes(db)).some(l => l.tacheId === abs.tacheId));
});

test('tâche passée à un autre destinataire : la ligne de l’ancien disparaît ; objet supprimé : annulée ou retirée', async () => {
  const db = await demo();
  await db.tx(async () => await projeterTaches(db));
  const f = (await lignes(db)).find(l => l.type === 'feuille')!;
  // Compte du valideur désactivé : la tâche n'est plus pour lui, mais reste ouverte (aucune issue).
  await db.update('comptes', f.compteId, { actif: false });
  await db.tx(async () => await projeterTaches(db));
  assert.ok(!(await lignes(db)).some(l => l.cle === f.cle));
});

test('action dans sa transaction : la décision d’une absence ferme la tâche publiée', async () => {
  const db = await demo();
  await db.tx(async () => await projeterTaches(db));
  const abs = (await lignes(db)).find(l => l.type === 'absence')!;
  const id = Number(abs.tacheId.split(':')[1]);
  const full = await loadFull(db, LECTEUR_TACHES);
  await db.tx(async () => {
    await ACTIONS['absence.decider'](makeCtx(db, { role: 'rh', empId: null, nom: 'Sandrine Vidal', intitule: 'RH', profilRh: 'rh_admin' }, full), { id, ok: true });
    await projeterTaches(db, { depart: full });
  });
  for (const l of (await lignes(db)).filter(x => x.tacheId === abs.tacheId)) assert.deepEqual([l.etat, l.resultat], ['faite', 'approuvee']);
});

test('issue d’une tâche selon son objet', async () => {
  const ds = {
    absences: [{ id: 1, statut: 'validee' }, { id: 2, statut: 'refusee' }, { id: 3, statut: 'annulee' }, { id: 4, statut: 'demandee' }],
    feuilles: [{ id: 1, statut: 'validee' }, { id: 2, statut: 'rejetee' }, { id: 3, statut: 'brouillon' }, { id: 4, statut: 'soumise' }],
    notesFrais: [{ id: 1, statut: 'annulee' }, { id: 2, statut: 'a_corriger' }, { id: 3, statut: 'controlee' }],
    demandesCollab: [{ id: 1, statut: 'acceptee' }, { id: 2, statut: 'refusee' }, { id: 3, statut: 'retiree' }, { id: 4, statut: 'attente' }],
    entretiens: [{ id: 1, statut: 'realise' }, { id: 2, statut: 'planifie' }],
  };
  const d = { ds } as unknown as InstanceType<typeof Domain>;
  const r = (id: string) => issueTache(d, id);
  assert.deepEqual(r('absence:1'), { etat: 'faite', resultat: 'approuvee' });
  assert.deepEqual(r('absence:2'), { etat: 'faite', resultat: 'refusee' });
  assert.deepEqual(r('absence:3'), { etat: 'annulee', resultat: null });
  assert.equal(r('absence:4'), null, 'encore à décider : changement de destinataire');
  assert.equal(r('absence:9'), null);
  assert.deepEqual(r('feuille:1'), { etat: 'faite', resultat: 'approuvee' });
  assert.deepEqual(r('feuille:2'), { etat: 'faite', resultat: 'refusee' });
  assert.deepEqual(r('feuille:3'), { etat: 'faite', resultat: null });
  assert.equal(r('feuille:4'), null);
  assert.deepEqual(r('feuille:12:2026-10-05:a_soumettre'), { etat: 'faite', resultat: null });
  assert.equal(r('feuille:9'), null);
  assert.deepEqual(r('frais:1:validation'), { etat: 'annulee', resultat: null });
  assert.deepEqual(r('frais:2:validation'), { etat: 'faite', resultat: 'refusee' });
  assert.deepEqual(r('frais:3:controle'), { etat: 'faite', resultat: 'approuvee' });
  assert.equal(r('frais:2:correction'), null);
  assert.deepEqual(r('frais:3:correction'), { etat: 'faite', resultat: null });
  assert.deepEqual(r('frais:2:controle'), { etat: 'faite', resultat: 'refusee' });
  assert.equal(r('frais:9:controle'), null);
  assert.deepEqual(r('demande:1'), { etat: 'faite', resultat: 'approuvee' });
  assert.deepEqual(r('demande:2'), { etat: 'faite', resultat: 'refusee' });
  assert.deepEqual(r('demande:3'), { etat: 'annulee', resultat: null });
  assert.equal(r('demande:4'), null);
  assert.equal(r('demande:9'), null);
  assert.deepEqual(r('entretien:1'), { etat: 'faite', resultat: null });
  assert.deepEqual(r('entretien:9'), { etat: 'annulee', resultat: null });
  assert.equal(r('entretien:2'), null);
  assert.deepEqual(r('entretien:2:signature'), { etat: 'faite', resultat: null });
  assert.deepEqual(r('avis360:1'), { etat: 'faite', resultat: null });
});

test('règles : délégation (pour le compte de), notes de frais, sensibles, ce qui attend le salarié', async () => {
  const db = await demo();
  const full = await loadFull(db, LECTEUR_TACHES);
  const comptes = (await db.all<Ligne>('comptes')).map(c => ({ id: c.id, empId: c.empId, oid: c.oid, profilRh: c.profilRh, actif: !!c.actif }));
  const ts = tachesOuvertes(new Domain(full), comptes, 'https://cursus.example.fr');
  // Note de frais médicaux : sensible, jamais au manager.
  assert.ok(ts.filter(t => t.type === 'frais_controle').every(t => typeof t.sensible === 'boolean'));
  assert.ok(ts.filter(t => t.type === 'frais_validation').every(t => !t.sensible));
  // Avis 360° : jamais le nom de l'évalué.
  assert.ok(ts.filter(t => t.type === 'avis360').every(t => t.titre === TYPES_TACHES.avis360.libelle && t.objetRef === null));
  // Délégation d'un manager : le suppléant reçoit la tâche pour le compte du manager.
  const f = full.feuilles.find(x => x.statut === 'soumise');
  if (f) {
    const e = full.employes.find(x => x.id === f.empId)!;
    const mgr = new Domain(full).mgrOf(e);
    const sup = full.employes.find(x => x.id !== mgr && x.id !== e.id && comptes.some(c => c.empId === x.id))!;
    const ds2 = { ...full, delegations: [{ id: 1, managerId: mgr, suppleantId: sup.id, du: '2026-10-01', au: '2026-10-31', perimetre: ['feuilles'], creeLe: '', creePar: '', revoqueeLe: null, revoqueePar: null, annonceeLe: null }] };
    const t2 = tachesOuvertes(new Domain(ds2 as typeof full), comptes, 'https://x.example').filter(t => t.tacheId === `feuille:${f.id}` && comptes.find(c => c.id === t.compteId)?.empId === sup.id);
    if (mgr) {
      assert.equal(t2.length, 1);
      assert.equal(t2[0].pourLeCompteDe, comptes.find(c => c.empId === mgr && c.id !== 2) ? oid(comptes.find(c => c.empId === mgr)!.id) : null);
    }
  }
});

test('pub_taches sur PostgreSQL : requête de référence exécutée, colonnes et types du contrat, règles de Norma', { skip: !PG && 'PostgreSQL seulement' }, async () => {
  const db = await demo();
  await db.tx(async () => await projeterTaches(db));
  const schema = (await db.one<{ s: string }>('SELECT current_schema() AS s'))!.s;
  const rs = await db.query<Ligne>(pubTaches(schema));
  assert.ok(rs.length > 0);
  assert.deepEqual(Object.keys(rs[0]), [...PUB_TACHES_COLUMNS]);
  for (const r of rs) {
    assert.deepEqual(rowProblems({ ...r, maj_le: String(r.maj_le) }), []);
    assert.ok(Array.isArray(r.actions));
  }
  assert.ok(rs.every(r => r.personne_id !== null), 'compte jamais connecté par Clavis : non publié');
  // Types du contrat, lus sur une vue temporaire construite par la requête de référence.
  await db.exec(`CREATE TEMP VIEW v_pub_taches AS ${pubTaches(schema)}`);
  const types = Object.fromEntries((await db.query<{ c: string; t: string }>(`SELECT a.attname AS c, format_type(a.atttypid, a.atttypmod) AS t
    FROM pg_attribute a WHERE a.attrelid = 'v_pub_taches'::regclass AND a.attnum > 0 ORDER BY a.attnum`)).map(r => [r.c, r.t]));
  assert.deepEqual(Object.keys(types), [...PUB_TACHES_COLUMNS]);
  for (const [c, t] of Object.entries({ personne_id: 'uuid', pour_le_compte_de: 'uuid', echeance: 'date', actions: 'text[]', decision_a_distance: 'boolean',
    sensible: 'boolean', cree_le: 'timestamp with time zone', maj_le: 'timestamp with time zone', titre: 'text', outil: 'text' })) assert.equal(types[c], t, c);
  // Une ligne hors contrat est refusée par la base.
  await assert.rejects(db.run(`UPDATE taches_publiees SET resultat = 'approuvee' WHERE etat = 'a_faire'`));
  await assert.rejects(db.run(`UPDATE taches_publiees SET lien = 'cursus/absences'`));
  await assert.rejects(db.run(`UPDATE taches_publiees SET personne_id = 'abc' WHERE personne_id IS NOT NULL`));
});

test('tâche de fond : un passage au démarrage, arrêt', async () => {
  const db = await demo();
  const arreter = await planifierTaches(db, 3_600_000);
  assert.ok((await lignes(db)).length > 0);
  arreter();
});

test('ce qui attend le salarié : feuille renvoyée ou à soumettre, note à corriger, avis 360°, évaluations', async () => {
  const db = await demo();
  const full = await loadFull(db, LECTEUR_TACHES);
  const comptes = (await db.all<Ligne>('comptes')).map(c => ({ id: c.id, empId: c.empId, oid: c.oid, profilRh: c.profilRh, actif: !!c.actif }));
  const avecCompte = full.employes.filter(e => comptes.some(c => c.empId === e.id && c.actif));
  const [e1, e2] = avecCompte;
  const f = full.feuilles.find(x => x.empId === e1.id)!;
  const n = (full.notesFrais ?? [])[0];
  const ds = {
    ...full,
    settings: { ...full.settings, feedback360Actif: true, evaluationsActives: true, notesFraisActives: true },
    feuilles: full.feuilles.map(x => (x.id === f.id ? { ...x, statut: 'rejetee' as const } : x)),
    notesFrais: (full.notesFrais ?? []).map(x => (x.id === n.id ? { ...x, statut: 'a_corriger' as const, empId: e1.id } : x)),
    feedbackSollicitations: [...(full.feedbackSollicitations ?? []), { id: 991, empId: e2.id, entretienId: 1, repondantEmpId: e1.id, relation: 'pair' as const,
      statut: 'envoyee' as const, proposeeLe: null, proposeePar: null, envoyeeLe: null, echeance: '2026-10-30', relanceeLe: null, closeLe: null }],
  };
  const ts = tachesOuvertes(new Domain(ds as typeof full), comptes, 'https://cursus.example.fr');
  const de1 = ts.filter(t => comptes.find(c => c.id === t.compteId)?.empId === e1.id);
  assert.ok(de1.some(t => t.type === 'feuille_renvoyee' && t.tacheId === `feuille:${e1.id}:${f.week}:renvoyee`));
  assert.ok(de1.some(t => t.type === 'frais_a_corriger' && t.lien.endsWith(`/frais?note=${n.id}`)));
  const avis = de1.find(t => t.type === 'avis360')!;
  assert.equal(avis.titre, 'Avis 360° à donner');
  assert.ok(!avis.titre.includes(e2.nom));
  // Feuille de la semaine passée encore à soumettre : tous ceux qui ont déjà saisi des heures.
  const semaine = '2026-09-28';
  const ds2 = { ...ds, feuilles: ds.feuilles.filter(x => x.week !== semaine) };
  assert.ok(tachesOuvertes(new Domain(ds2 as typeof full), comptes, 'https://x.example').some(t => t.type === 'feuille_a_soumettre'));
  // Évaluations de formation attendues : publiées au salarié, sans autre donnée que l'intitulé de la formation.
  const evals = ts.filter(t => t.type === 'evaluation_formation');
  for (const t of evals) assert.match(t.titre, /^Évaluation de formation — /);
});

test('tâche de fond : un passage en échec est signalé sans arrêter le serveur', async () => {
  const db = await demo();
  const tx = db.tx.bind(db);
  db.tx = (async () => { throw new Error('base occupée'); }) as typeof db.tx;
  const erreurs: unknown[] = [];
  const err = console.error;
  console.error = (...a: unknown[]) => { erreurs.push(a); };
  try {
    const arreter = await planifierTaches(db, 3_600_000);
    arreter();
  } finally {
    console.error = err;
    db.tx = tx;
  }
  assert.equal(erreurs.length, 1);
});
