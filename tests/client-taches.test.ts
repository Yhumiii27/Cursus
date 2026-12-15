// Tronc commun des menus, « Mes tâches », « Mes approbations » et encart « À traiter » du client (Norma 2.4, COQUE.md
// § 2 bis), sous node --test : bloc de la barre latérale (layout/tronc.ts), composants de la charte repris tels quels
// (MyTasks, MyApprovals) avec la traduction de Norma (i18n/charte.ts) et le `next/link` de Cursus (charte/lien.tsx),
// lecture partagée des tâches (state/taches.ts), bandeau « source indisponible ».
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

await import('./outils/rendu.ts');
const { cleanup, fireEvent, render, screen } = await import('@testing-library/react');
const { createElement } = await import('react');
const { poserMagasin } = await import('./outils/store-factice.ts');
const { UI_DEPART } = await import('./outils/banc-client.ts');
const { sansReprises, tronc, VUES_REPRISES } = await import('../client/src/layout/tronc.ts');
const { baseNavProblems } = await import('../norma/charte/ds/base-nav.ts');
const { comptesTaches, lireTaches, oublierTaches, poserTaches } = await import('../client/src/state/taches.ts');
const { MesApprobations, MesTaches, dansLaPortee } = await import('../client/src/pages/MesTaches.tsx');
const { ATraiter } = await import('../client/src/components/ATraiter.tsx');
const { enFrancaisCharte, tCharte } = await import('../client/src/i18n/charte.ts');
const { default: Lien, naviguerSurPlace } = await import('../client/src/charte/lien.tsx');
const { choisirLangue } = await import('../client/src/i18n/langue.ts');
type TaskRow = import('../norma/charte/ds/task-rules.ts').TaskRow;
type TachesLues = import('../client/src/api.ts').TachesLues;

afterEach(() => { cleanup(); oublierTaches(); poserMagasin(null); choisirLangue('fr'); });

const ligne = (o: Partial<TaskRow>): TaskRow => ({
  outil: 'cursus', tache_id: 'feuille:1', nature: 'approbation', type: 'feuille', type_libelle: 'Feuille de temps à valider', type_libelle_en: 'Timesheet to approve',
  objet_ref: null, titre: 'Feuille de temps de Mehdi', personne_id: 'p', pour_le_compte_de: null, etat: 'a_faire', resultat: null, echeance: '2026-10-12',
  priorite: 'normale', actions: ['ouvrir', 'approuver', 'refuser'], decision_a_distance: false, sensible: false, projet: null, site: null, filiale: null,
  lien: 'https://cursus.example.fr/temps', version: '1', maj_le: '2026-10-01T00:00:00Z', ...o,
});
const LIGNES: TaskRow[] = [
  ligne({}),
  ligne({ outil: 'vigie', tache_id: 'action:AC-1', nature: 'tache', type: 'action', type_libelle: 'Action QSE', titre: 'Mettre à jour la consigne', echeance: '2026-10-08', actions: ['ouvrir'], lien: 'https://vigie.example/actions' }),
  ligne({ outil: 'codex', tache_id: 'step:1', type: 'circuit_step', type_libelle: 'Étape de circuit', titre: 'Procédure d’accueil', echeance: null, lien: 'https://codex.example/d', sensible: true }),
  ligne({ outil: 'cursus', tache_id: 'entretien:3', nature: 'tache', type: 'entretien', type_libelle: 'Entretien à mener', titre: 'Entretien annuel', etat: 'faite', actions: ['ouvrir'] }),
];
const LUES: TachesLues = { aujourdhui: '2026-10-10', lignes: LIGNES, indisponibles: ['crucible'], simulees: true };

test('tronc : Accueil, Mes tâches, Mes approbations, Mes temps, Mes absences ; entrées métier selon les écrans ouverts', () => {
  const e = tronc({ accueil: 'portail', vues: ['portail', 'temps', 'absences'], comptes: { tasks: 2, approvals: 1, home: 3, mytime: 0 } });
  assert.deepEqual(e.map(x => [x.id, x.view, x.href, x.label, x.badge ?? 0]), [
    ['home', 'portail', '/', 'Home', 3], ['tasks', 'taches', '/taches', 'My tasks', 2], ['approvals', 'approbations', '/approbations', 'My approvals', 1],
    ['mytime', 'temps', '/temps', 'My time', 0], ['myleave', 'absences', '/absences', 'My leave', 0],
  ]);
  assert.deepEqual(baseNavProblems(e.map(x => ({ id: x.id, common: ['home', 'tasks', 'approvals'].includes(x.id) }))), []);
  assert.ok(e.every(x => typeof x.icon === 'object' || typeof x.icon === 'function'));
  // Référent HSE (ni temps ni absences) : les trois entrées communes seulement.
  assert.deepEqual(tronc({ accueil: 'dashboard', vues: ['dashboard', 'formations'] }).map(x => x.id), ['home', 'tasks', 'approvals']);
  assert.deepEqual(tronc({ accueil: 'frais', vues: ['frais', 'absences'] }).map(x => x.id), ['home', 'tasks', 'approvals', 'myleave']);
});

test('sansReprises : Accueil, Temps, Absences quittent leur section avec leur pastille ; section vidée retirée', () => {
  const { groupes, comptes } = sansReprises([
    ['My space', [{ view: 'portail', badge: 2 }, { view: 'entretiens' }]],
    ['Time & absences', [{ view: 'temps', badge: 1 }, { view: 'absences' }]],
    ['Organisation', [{ view: 'organigramme' }]],
  ]);
  assert.deepEqual(groupes.map(([g, i]) => [g, i.map(x => x.view)]), [['My space', ['entretiens']], ['Organisation', ['organigramme']]]);
  assert.deepEqual(comptes, { home: 2, mytime: 1 });
  assert.deepEqual(Object.keys(VUES_REPRISES), ['portail', 'temps', 'absences']);
});

test('lecture partagée : une lecture par instantané, la précédente gardée si la lecture échoue, oubliée à la déconnexion', async () => {
  const pour = {};
  let n = 0;
  await lireTaches(pour, async () => { n++; return LUES; });
  await lireTaches(pour, async () => { n++; return LUES; });
  assert.equal(n, 1);
  assert.deepEqual(comptesTaches(LUES), { tasks: 1, approvals: 2 });
  assert.deepEqual(comptesTaches(null), { tasks: 0, approvals: 0 });
  await lireTaches({}, async () => { throw new Error('réseau'); });
  // La précédente reste affichée (poserTaches n'a pas été rappelée).
  poserTaches(LUES);
  oublierTaches();
});

function magasin(ui = {}) {
  const appels: Record<string, unknown>[] = [];
  const data = {};
  poserMagasin({ data, ui: { ...UI_DEPART, ...ui }, setUi: (p: Record<string, unknown>) => appels.push(p), go: (v: string) => appels.push({ go: v }) } as never);
  return { data, appels };
}

test('Mes tâches : toutes les tâches de la suite, bandeau des sources illisibles, simulation signalée, portée « Cet outil »', async () => {
  const { data, appels } = magasin();
  await lireTaches(data, async () => LUES);
  render(createElement(MesTaches));
  screen.getByRole('heading', { level: 1, name: 'Mes tâches' });
  screen.getByText('Mettre à jour la consigne');
  screen.getByText('Feuille de temps de Mehdi');
  screen.getByText(/Crucible : source indisponible/);
  screen.getByText('Tâches des autres outils simulées (jeu de démonstration)');
  // Vues de la charte, traduites par Norma (« Calendrier », pas l'« Agenda » de Cursus).
  fireEvent.click(screen.getByRole('button', { name: 'Calendrier' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cet outil' }));
  assert.deepEqual(appels, [{ tachesVue: 'calendrier' }, { tachesPortee: 'outil' }]);
  assert.deepEqual(dansLaPortee(LIGNES, 'outil').map(r => r.tache_id), ['feuille:1', 'entretien:3']);
  assert.equal(dansLaPortee(LIGNES, 'suite').length, 4);
});

test('Mes tâches, portée Cursus et tableau : sans bandeau ni simulation ; chargement avant la lecture', async () => {
  magasin({ tachesPortee: 'outil', tachesVue: 'kanban' });
  render(createElement(MesTaches));
  screen.getByText('Chargement…');
  cleanup();
  poserTaches(LUES);
  render(createElement(MesTaches));
  assert.ok(!screen.queryByText(/source indisponible/));
  assert.ok(!screen.queryByText(/simulées/));
  assert.ok(!screen.queryByText('Mettre à jour la consigne'));
  screen.getByText('Entretien annuel');
});

test('Mes approbations : approbations de la suite, titre sensible d’un autre outil réduit à son type, aucune décision ici (phase 1)', async () => {
  magasin();
  render(createElement(MesApprobations));
  screen.getByText('Chargement…');
  cleanup();
  poserTaches(LUES);
  render(createElement(MesApprobations));
  screen.getByRole('heading', { level: 1, name: 'Mes approbations' });
  screen.getByText('Feuille de temps de Mehdi');
  assert.ok(!screen.queryByText('Procédure d’accueil'), 'titre sensible hors de Codex');
  assert.ok(!screen.queryByRole('button', { name: 'Approuver' }));
  assert.ok(screen.getAllByRole('link', { name: /Ouvrir/ }).length >= 2);
});

test('À traiter : trois tâches ouvertes au plus, par échéance (sans échéance en dernier), lien vers Mes tâches ; rien sans tâche ouverte', async () => {
  const { data, appels } = magasin();
  await lireTaches(data, async () => ({ ...LUES, lignes: [...LIGNES, ligne({ tache_id: 'feuille:9', titre: 'Quatrième', echeance: '2026-12-01' })] }));
  render(createElement(ATraiter));
  screen.getByText('À traiter');
  // Par échéance : 8 oct., 12 oct., 1er déc. ; la tâche sans échéance vient après et sort des trois.
  assert.deepEqual([...document.querySelectorAll('.coque-task-title')].map(a => a.textContent), ['Mettre à jour la consigne', 'Feuille de temps de Mehdi', 'Quatrième']);
  assert.ok(!screen.queryByText('Étape de circuit'), 'sans échéance : après les trois premières');
  assert.ok(!screen.queryByText('Entretien annuel'), 'tâche faite');
  fireEvent.click(screen.getByRole('link', { name: 'Toutes mes tâches' }));
  assert.deepEqual(appels, [{ go: 'taches' }]);
  cleanup();
  poserTaches({ ...LUES, lignes: [LIGNES[3]] });
  const { container } = render(createElement(ATraiter));
  assert.equal(container.innerHTML, '');
});

test('traduction de la charte : français de Norma d’abord, puis celui de Cursus ; anglais sans contexte', () => {
  assert.equal(enFrancaisCharte('Calendar'), 'Calendrier');
  assert.equal(enFrancaisCharte('Approve'), 'Approuver');
  assert.equal(enFrancaisCharte('Loading…'), 'Chargement…');
  assert.equal(tCharte('en')('Approved#fem'), 'Approved');
  assert.equal(tCharte('fr')('My tasks'), 'Mes tâches');
});

test('lien de la charte : un lien interne change l’adresse sans recharger, un autre reste ordinaire', () => {
  let pops = 0;
  const onPop = () => { pops++; };
  addEventListener('popstate', onPop);
  render(createElement(Lien, { href: '/taches?vue=kanban', scroll: false }, 'interne'));
  fireEvent.click(screen.getByText('interne'));
  assert.equal(location.pathname + location.search, '/taches?vue=kanban');
  assert.equal(pops, 1);
  const base = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  assert.equal(naviguerSurPlace(base, 'https://vigie.example/actions'), false);
  assert.equal(naviguerSurPlace({ ...base, ctrlKey: true }, '/taches'), false);
  assert.equal(naviguerSurPlace(base, '/taches', '_blank'), false);
  assert.equal(naviguerSurPlace(base, '/taches', '_self'), true);
  removeEventListener('popstate', onPop);
});
