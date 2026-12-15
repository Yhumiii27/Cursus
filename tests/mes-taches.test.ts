// « Mes tâches » et « Mes approbations » (Norma 2.4, COQUE.md § 2 bis, contrat norma/contrats/taches-v1.md § 4) : lecture
// de matrix.pub_taches filtrée sur l'identifiant Clavis de la personne (et ses suppléances), bandeau « source
// indisponible » d'après matrix.pub_taches_sources, lecture refusée = bandeau (jamais d'erreur), simulation de la
// démonstration, tâches de Cursus lues dans sa projection et jamais en double, variable CURSUS_SUITE_TASKS validée,
// route GET /api/taches (session et en-tête d'espace exigés).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
process.env.CURSUS_TODAY = '2026-10-10';
process.env.CURSUS_PUBLIC_URL = 'https://cursus.example.fr';

const { PG, nouvelleBase } = await import('./base.ts');
const { seedDemo } = await import('../server/src/seed.ts');
const { projeterTaches } = await import('../server/src/taches-publiees.ts');
const { createApp } = await import('../server/src/app.ts');
const { empreinteSession, sign } = await import('../server/src/auth.ts');
const { problemesConfig, modeTachesSuite, problemesTachesSuite } = await import('../server/src/config.ts');
const { ligneTache, lireTachesSuite, tachesPropres, tachesSimulees, toutesTaches, VUES_TACHES_SUITE } = await import('../server/src/integrations/matrix/taches.ts');
const { baseCounts, PUB_TACHES_COLUMNS, rowProblems } = await import('../norma/charte/ds/task-rules.ts');
type Db = Awaited<ReturnType<typeof nouvelleBase>>;

const serveurs: Server[] = [];
after(() => { for (const s of serveurs) s.close(); });

const MOI = '00000000-0000-4000-8000-000000000042';
const AUTRE = '00000000-0000-4000-8000-000000000099';
const oid = (id: number) => `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`;

/** Ligne de matrix.pub_taches telle que la rend le serveur (dates en Date, actions en jsonb). */
const brute = (o: Record<string, unknown> = {}): Record<string, unknown> => ({
  outil: 'vigie', tache_id: 'action:AC-1', nature: 'tache', type: 'action', type_libelle: 'Action QSE', type_libelle_en: 'QHSE action', objet_ref: 'AC-1',
  titre: 'Mettre à jour la consigne', personne_id: MOI, pour_le_compte_de: null, etat: 'a_faire', resultat: null, echeance: new Date('2026-10-12T00:00:00Z'),
  priorite: 'normale', actions: ['ouvrir'], decision_a_distance: false, sensible: false, projet: null, site: null, filiale: null,
  lien: 'https://vigie.example/actions?sel=AC-1', version: 3, cree_le: new Date('2026-10-01T08:00:00Z'), maj_le: new Date('2026-10-02T08:00:00Z'), ...o,
});

test('CURSUS_SUITE_TASKS : off, simulation, views ; défaut simulation en démonstration, off sinon ; valeur illisible refusée', () => {
  assert.equal(modeTachesSuite({}), 'off');
  assert.equal(modeTachesSuite({ CURSUS_DEMO: '1' }), 'simulation');
  assert.equal(modeTachesSuite({ CURSUS_SUITE_TASKS: ' Views ' }), 'views');
  assert.equal(modeTachesSuite({ CURSUS_DEMO: '1', CURSUS_SUITE_TASKS: 'off' }), 'off');
  assert.equal(modeTachesSuite({ CURSUS_SUITE_TASKS: 'oui' }), 'off');
  assert.deepEqual(problemesTachesSuite({}), []);
  assert.deepEqual(problemesTachesSuite({ CURSUS_SUITE_TASKS: 'simulation' }), []);
  assert.deepEqual(problemesTachesSuite({ CURSUS_SUITE_TASKS: 'views', DATABASE_URL: 'postgres://x@h/b' }), []);
  assert.match(problemesTachesSuite({ CURSUS_SUITE_TASKS: 'oui' })[0], /CURSUS_SUITE_TASKS vaut « oui »/);
  assert.match(problemesTachesSuite({ CURSUS_SUITE_TASKS: 'views' })[0], /serveur PostgreSQL commun/);
  assert.ok(problemesConfig({ CURSUS_SUITE_TASKS: 'oui' }).some(e => /CURSUS_SUITE_TASKS/.test(e)), 'refusée au démarrage');
});

test('ligneTache : forme du contrat, dates et booléens normalisés, ligne hors contrat écartée', () => {
  const l = ligneTache(brute())!;
  assert.equal(l.echeance, '2026-10-12');
  assert.equal(l.maj_le, '2026-10-02T08:00:00.000Z');
  assert.equal(l.version, '3');
  assert.deepEqual(rowProblems(l), []);
  // jsonb lu comme texte, booléens SQLite, échéance en texte, identifiants non textuels.
  const t = ligneTache(brute({ actions: '["ouvrir","approuver","refuser"]', nature: 'approbation', sensible: 1, decision_a_distance: 0, echeance: '2026-10-20', maj_le: '2026-10-03T00:00:00Z', cree_le: null, pour_le_compte_de: 7, personne_id: 12 }))!;
  assert.deepEqual(t.actions, ['ouvrir', 'approuver', 'refuser']);
  assert.equal(t.sensible, true);
  assert.equal(t.decision_a_distance, false);
  assert.equal(t.echeance, '2026-10-20');
  assert.equal(t.cree_le, undefined);
  assert.equal(t.pour_le_compte_de, '7');
  assert.equal(t.personne_id, '12');
  assert.deepEqual(ligneTache(brute({ actions: 'pas du json' }))!.actions, []);
  assert.deepEqual(ligneTache(brute({ actions: '{"a":1}' }))!.actions, []);
  assert.deepEqual(ligneTache(brute({ actions: 3 }))!.actions, []);
  assert.equal(ligneTache(brute({ etat: 'perdue' })), null, 'état hors contrat');
  assert.equal(ligneTache(brute({ lien: '/actions' })), null, 'lien relatif');
  assert.equal(ligneTache(brute({ personne_id: null, version: null, maj_le: null, echeance: 5 })), null);
});

test('simulation : lignes fictives des autres outils au contrat, datées du jour métier', () => {
  const s = tachesSimulees('2026-10-10', new Date('2026-10-10T08:00:00Z'));
  assert.ok(s.length >= 4);
  for (const r of s) assert.deepEqual(rowProblems(r), [], r.tache_id);
  assert.ok(!s.some(r => r.outil === 'cursus'), 'jamais une tâche de Cursus simulée');
  assert.ok(s.some(r => r.nature === 'approbation') && s.some(r => r.echeance! < '2026-10-10'));
});

test('lecture de matrix.pub_taches : filtre sur la personne et ses suppléances, bandeau des sources, lecture refusée = bandeau', async () => {
  const db = await nouvelleBase();
  const appels: { sql: string; params: readonly string[] }[] = [];
  const lire = async (sql: string, params: readonly string[]) => {
    appels.push({ sql, params });
    if (sql.includes(VUES_TACHES_SUITE.sources)) return [{ outil: 'codex' }];
    return [brute(), brute({ tache_id: 'action:AC-1', maj_le: new Date('2026-10-01T00:00:00Z') }), brute({ tache_id: 'x', etat: 'inconnu' }),
      brute({ outil: 'codex', tache_id: 'step:1', nature: 'approbation', actions: ['ouvrir', 'approuver'], personne_id: AUTRE, pour_le_compte_de: MOI })];
  };
  const r = await lireTachesSuite(db, { mode: 'views', personneId: MOI, today: '2026-10-10', lire });
  assert.equal(r.simulees, false);
  assert.deepEqual(r.indisponibles, ['codex']);
  assert.equal(r.lignes.length, 2, 'doublon et ligne hors contrat écartés');
  assert.equal(r.lignes.find(l => l.tache_id === 'action:AC-1')!.maj_le, '2026-10-02T08:00:00.000Z', 'la plus récente gardée');
  assert.deepEqual(baseCounts(r.lignes), { tasks: 1, approvals: 1 });
  assert.match(appels[0].sql, new RegExp(`SELECT ${PUB_TACHES_COLUMNS.join(', ')} FROM matrix\\.pub_taches WHERE personne_id::text = \\? OR pour_le_compte_de::text = \\?`));
  assert.deepEqual(appels[0].params, [MOI, MOI]);
  assert.match(appels[1].sql, /FROM matrix\.pub_taches_sources WHERE etat <> 'ok'/);

  // Sources illisibles seules : les tâches restent, sans bandeau.
  const sansSources = await lireTachesSuite(db, { mode: 'views', personneId: MOI, today: '2026-10-10', lire: async sql => { if (sql.includes('sources')) throw new Error('refusé'); return [brute()]; } });
  assert.equal(sansSources.lignes.length, 1);
  assert.deepEqual(sansSources.indisponibles, []);

  // Lecture refusée (lien non accordé, vue absente) : bandeau « Matrix », jamais d'exception.
  const refus = await lireTachesSuite(db, { mode: 'views', personneId: MOI, today: '2026-10-10', lire: async () => { throw new Error('permission denied for schema matrix'); } });
  assert.deepEqual(refus, { lignes: [], indisponibles: ['matrix'], simulees: false });
  const refusTexte = await lireTachesSuite(db, { mode: 'views', personneId: MOI, today: '2026-10-10', lire: async () => { throw 'coupure'; } });
  assert.deepEqual(refusTexte.indisponibles, ['matrix']);

  // Lecture par défaut : hors PostgreSQL (ou vue absente du serveur de test), bandeau.
  const parDefaut = await lireTachesSuite(db, { mode: 'views', personneId: MOI, today: '2026-10-10' });
  assert.deepEqual(parDefaut.indisponibles, ['matrix']);
  if (!PG) assert.deepEqual(parDefaut.lignes, []);
  // Sur PostgreSQL, la lecture par défaut passe par la base de Cursus (requête et paramètres tels quels).
  const vues: unknown[][] = [];
  const pg = { moteur: 'pg', query: async (sql: string, params: unknown[]) => { vues.push([sql, params]); return sql.includes('pub_taches_sources') ? [] : [brute()]; } };
  const lu = await lireTachesSuite(pg as never, { mode: 'views', personneId: MOI, today: '2026-10-10' });
  assert.equal(lu.lignes.length, 1);
  assert.deepEqual(lu.indisponibles, []);
  assert.deepEqual(vues[0][1], [MOI, MOI]);

  // Sans identifiant Clavis : rien à lire. Mode off : rien. Simulation : les lignes fictives.
  assert.deepEqual(await lireTachesSuite(db, { mode: 'views', personneId: null, today: '2026-10-10', lire }), { lignes: [], indisponibles: [], simulees: false });
  assert.deepEqual(await lireTachesSuite(db, { mode: 'off', personneId: MOI, today: '2026-10-10', lire }), { lignes: [], indisponibles: [], simulees: false });
  const sim = await lireTachesSuite(db, { mode: 'simulation', personneId: null, today: '2026-10-10' });
  assert.equal(sim.simulees, true);
  assert.ok(sim.lignes.length > 0);
});

async function demo(): Promise<Db> {
  const db = await nouvelleBase();
  await seedDemo(db);
  for (const c of await db.all<{ id: number }>('comptes')) if (c.id !== 2) await db.update('comptes', c.id, { oid: oid(c.id) });
  await db.tx(async () => await projeterTaches(db));
  return db;
}

test('tâches de Cursus : lues dans la projection par le compte, même sans Matrix, jamais en double avec Matrix', async () => {
  const db = await demo();
  const proj = await db.all<{ compteId: number; tacheId: string }>('tachesPubliees');
  const compteId = proj[0].compteId;
  const compte = await db.get<{ id: number; oid: string | null }>('comptes', compteId);
  const propres = await tachesPropres(db, compte!);
  assert.equal(propres.length, proj.filter(p => p.compteId === compteId).length);
  for (const r of propres) assert.deepEqual(rowProblems(r), [], r.tache_id);
  assert.ok(propres.every(r => r.outil === 'cursus'));
  // Compte jamais connecté par Clavis : identifiant de compte à la place de l'identifiant Clavis.
  const sansOid = await tachesPropres(db, { id: compteId, oid: null });
  assert.ok(sansOid.every(r => r.personne_id === propres.find(p => p.tache_id === r.tache_id)!.personne_id));
  const ailleurs = await tachesPropres(db, { id: 99_999, oid: null });
  assert.deepEqual(ailleurs, []);

  // Matrix illisible : les tâches de Cursus restent, avec le bandeau.
  const refus = await toutesTaches(db, { mode: 'views', compte: compte!, today: '2026-10-10', lire: async () => { throw new Error('refusé'); } });
  assert.equal(refus.lignes.length, propres.length);
  assert.deepEqual(refus.indisponibles, ['matrix']);

  // Une tâche de Cursus relue dans Matrix n'est comptée qu'une fois (la projection l'emporte).
  const copie = { ...propres[0], tache_id: propres[0].tache_id, titre: 'ancien titre', maj_le: '2099-01-01T00:00:00Z' };
  const lire = async (sql: string) => (sql.includes('sources') ? [] : [copie, brute({ personne_id: compte!.oid })]);
  const toutes = await toutesTaches(db, { mode: 'views', compte: compte!, today: '2026-10-10', lire });
  assert.equal(toutes.lignes.length, propres.length + 1);
  assert.equal(toutes.lignes.find(r => r.outil === 'cursus' && r.tache_id === propres[0].tache_id)!.titre, propres[0].titre);
});

/** Session ouverte en base pour un compte, cookie signé comme par Cursus. */
async function cookieDe(db: Db, compteId: number, role: string) {
  const id = randomBytes(32).toString('base64url');
  await db.insert('connexions', { id: empreinteSession(id), compteId, role, methode: 'local', demoComptes: {}, creation: new Date().toISOString(), expiration: new Date(Date.now() + 3600_000).toISOString(), activite: null });
  return `cursus_session=${id}.${await sign(db, id)}`;
}

test('GET /api/taches : session et en-tête d’espace exigés ; tâches de la personne seulement, jour métier', async () => {
  const db = await demo();
  const app = createApp(db, { production: false, journalRequetes: false, compression: false });
  const serveur = await new Promise<Server>(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  serveurs.push(serveur);
  const base = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  const get = async (cookie?: string, espace: string | null = 'collaborateur') =>
    await fetch(`${base}/api/taches`, { headers: { ...(cookie ? { cookie } : {}), ...(espace ? { 'x-cursus-espace': espace } : {}) } });
  assert.equal((await get()).status, 401);
  const proj = await db.all<{ compteId: number; tacheId: string }>('tachesPubliees');
  const compteId = proj[0].compteId;
  const c = await db.get<{ empId: number | null }>('comptes', compteId);
  const role = c!.empId == null ? 'rh' : 'collaborateur';
  const cookie = await cookieDe(db, compteId, role);
  assert.equal((await get(cookie, null)).status, 403, 'garde de navigation : en-tête d’espace exigé');
  const r = await get(cookie, role);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const corps = await r.json() as { aujourdhui: string; lignes: { tache_id: string; outil: string }[]; indisponibles: string[]; simulees: boolean };
  assert.equal(corps.aujourdhui, '2026-10-10');
  assert.equal(corps.simulees, false, 'hors démonstration, sans CURSUS_SUITE_TASKS : off');
  assert.deepEqual(corps.indisponibles, []);
  assert.deepEqual(corps.lignes.map(l => l.tache_id).sort(), proj.filter(p => p.compteId === compteId).map(p => p.tacheId).sort());
});
