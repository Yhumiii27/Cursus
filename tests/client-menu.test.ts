// Barre latérale à un niveau (Norma 3.4, norma/charte/COQUE.md § 2 quater ; décision du propriétaire du 16 décembre 2026) :
// menu de chaque espace (client/src/layout/menu.ts) sur le jeu de démonstration, tous les modules activés — au plus
// 5 sections et 12 lignes sur l'écran de référence 1366 × 768 (`railProblem` de la charte, sélecteur d'espace compté) ;
// aucune page perdue (tronc, sections, pages sorties de la barre, ou accueil de l'espace) ; répartition retenue pour
// l'espace RH ; volet et accordéon (client/src/layout/rail.tsx) ; onglets de Mes temps.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.CURSUS_TODAY = '2026-10-10';

await import('./outils/rendu.ts');
const { poserMagasin } = await import('./outils/store-factice.ts');
const { cleanup, fireEvent, render } = await import('@testing-library/react');
const { createElement } = await import('react');
const { SqliteDb: Db } = await import('../server/src/db.ts');
const { seedDemo } = await import('../server/src/seed.ts');
const { buildSnapshot, currentUser } = await import('../server/src/dataset.ts');
const { vuesDe } = await import('../shared/constants.ts');
const { menuBarre, navGroups } = await import('../client/src/layout/menu.ts');
const { SectionRail, SectionsRail } = await import('../client/src/layout/rail.tsx');
const { railProblem, railRows } = await import('../norma/charte/ds/coque-rules.ts');
const { enFrancais } = await import('../client/src/i18n/traduire.ts');

type Dataset = Awaited<ReturnType<typeof buildSnapshot>>;
type Role = Dataset['user']['role'];
afterEach(() => cleanup());

const db = new Db(':memory:');
await seedDemo(db);
async function donnees(empId: number | null, role: Role): Promise<Dataset> {
  const c = ((await db.one(empId ? 'SELECT id FROM comptes WHERE emp_id = ?' : 'SELECT id FROM comptes WHERE emp_id IS NULL', empId ? [empId] : [])) as { id: number }).id;
  const data = await buildSnapshot(db, (await currentUser(db, { compteId: c, role, methode: 'demo' }))!);
  // Tous les modules activés : la barre la plus longue de chaque espace.
  return { ...data, settings: { ...data.settings, notesFraisActives: true, objectifsActifs: true, feedback360Actif: true, planningActif: true, pointageActif: true } };
}
/** Accueil de l'espace (comme `allowedView` de state/store.tsx) : vue initiale réglée du service RH, sinon le premier écran. */
const accueilDe = (data: Dataset, role: Role) => {
  const vues = vuesDe(role, data.user.profilRh);
  const initiale = role === 'rh' ? data.settings.vueInitiale : undefined;
  return (initiale && vues.includes(initiale) ? initiale : vues[0]) as never;
};

// Comptes de démonstration : administratrice RH, gestionnaire RH (14), référente HSE (23), paie (7), lecture seule (11),
// manager (12), collaborateur (2).
const COMPTES: [string, number | null, Role][] = [
  ['RH (administratrice)', null, 'rh'], ['RH (gestionnaire)', 14, 'rh'], ['HSE', 23, 'rh'], ['Paie', 7, 'rh'], ['Lecture', 11, 'rh'],
  ['Manager', 12, 'manager'], ['Collaborateur', 2, 'collaborateur'],
];

test('chaque espace : 5 sections au plus, 12 lignes au plus (sélecteur d’espace compté), aucune page perdue', async () => {
  for (const [nom, empId, role] of COMPTES) {
    const data = await donnees(empId, role);
    const accueil = accueilDe(data, role);
    const vues = vuesDe(role, data.user.profilRh);
    poserMagasin({ data });
    const m = menuBarre(data, role, { accueil, vues });
    const forme = { base: m.tronc.length, sections: m.sections.length, selectors: 1 };
    assert.equal(railProblem(forme), null, `${nom} : ${railProblem(forme)}`);
    // Aucune page perdue : chaque page de l'ancien menu est dans la barre, sortie de la barre (recherche ⌘K) ou l'accueil.
    const atteintes = new Set([accueil, ...m.tronc.map(e => e.view), ...m.sections.flatMap(s => s.items.map(i => i.view)), ...m.horsBarre.flatMap(([, i]) => i.map(x => x.view))]);
    for (const [, items] of navGroups(data, role)) for (const i of items) assert.ok(atteintes.has(i.view), `${nom} : ${i.view} perdue`);
    // Pas de doublon de l'accueil, Pointages en onglet de Mes temps.
    const dansSections = m.sections.flatMap(s => s.items.map(i => i.view));
    assert.ok(!dansSections.includes(accueil), `${nom} : l'accueil est aussi dans une section`);
    if (vues.includes('temps')) assert.ok(!dansSections.includes('pointages'), `${nom} : Pointages encore dans la barre`);
    for (const s of m.sections) assert.ok(s.icon, `${nom} : ${s.label} sans icône`);
  }
});

test('espace RH : répartition retenue (Pilotage, Collaborateurs, Compétences et prévention, Projets et déplacements, Administration) ; 12 lignes', async () => {
  const data = await donnees(null, 'rh');
  poserMagasin({ data });
  const m = menuBarre(data, 'rh', { accueil: accueilDe(data, 'rh'), vues: vuesDe('rh', data.user.profilRh) });
  assert.deepEqual(m.tronc.map(e => e.id), ['home', 'tasks', 'approvals', 'mytime', 'myleave']);
  assert.deepEqual(m.sections.map(s => [s.label, s.items.map(i => i.view)]), [
    ['Steering', ['echeances', 'budget', 'indicateurs']],
    ['Employees', ['collaborateurs', 'equipes', 'organigramme', 'entretiens', 'site']],
    ['Skills & prevention', ['formations', 'habilitations', 'prevention']],
    ['Projects & travel', ['missions', 'voyages', 'chantiers', 'frais']],
    ['Administration', ['referentiels', 'parametres']],
  ]);
  assert.equal(railRows({ base: m.tronc.length, sections: m.sections.length, selectors: 1 }), 12);
  assert.deepEqual(m.horsBarre.flatMap(([, i]) => i.map(x => x.view)), ['pointages']);
  assert.equal(enFrancais('Skills & prevention'), 'Compétences et prévention');
  assert.equal(enFrancais('Menu sections'), 'Sections du menu');
});

test('manager : 10 lignes au plus ; Équipe (accueil) quitte « Mon équipe »', async () => {
  const data = await donnees(12, 'manager');
  poserMagasin({ data });
  const m = menuBarre(data, 'manager', { accueil: accueilDe(data, 'manager'), vues: vuesDe('manager') });
  assert.ok(railRows({ base: m.tronc.length, sections: m.sections.length, selectors: 1 }) <= 10);
  assert.ok(!m.sections.some(s => s.items.some(i => i.view === 'collaborateurs')));
});

// — Volet et accordéon (layout/rail.tsx) —

const lien = (l: string) => createElement('a', { key: l, href: `/${l}`, className: 'coque-entry is-item' }, l);
type PropsSections = Parameters<typeof SectionsRail>[0];
type PropsSection = Parameters<typeof SectionRail>[0];
const section = (label: string, actif: boolean) =>
  createElement(SectionRail, { key: label, label, icon: (() => null) as never, actif } as unknown as PropsSection, lien(`${label.toLowerCase()}1`), lien(`${label.toLowerCase()}2`));
const banc = (rail: boolean, page = 'b1') =>
  render(createElement(SectionsRail, { page, rail, toujoursReduite: false } as unknown as PropsSections, section('A', page.startsWith('a')), section('B', page.startsWith('b'))));

test('barre déployée : accordéon, une seule section ouverte, celle de la page affichée par défaut', () => {
  const r = banc(false);
  assert.ok(r.queryByText('b1') && !r.queryByText('a1'), 'section de la page ouverte');
  fireEvent.click(r.getByRole('button', { name: 'A' }));
  assert.ok(r.queryByText('a1') && !r.queryByText('b1'), 'une seule section ouverte');
  assert.equal(r.getByRole('button', { name: 'A' }).getAttribute('aria-expanded'), 'true');
});

test('rail : un clic ouvre le volet (dans <body>), Échap le ferme', () => {
  const r = banc(true);
  assert.equal(document.querySelector('.coque-flyout'), null);
  fireEvent.click(r.getByRole('button', { name: 'A' }));
  const volet = document.querySelector('.coque-flyout');
  assert.ok(volet && volet.parentElement === document.body && volet.textContent?.includes('a1'));
  fireEvent.keyDown(document, { key: 'Escape' });
  assert.equal(document.querySelector('.coque-flyout'), null);
});

test('coque : barre à un niveau branchée, pied = la personne, onglets de Mes temps sur les deux pages', () => {
  const shell = readFileSync('client/src/layout/Shell.tsx', 'utf8');
  assert.match(shell, /<SectionsRail /);
  assert.match(shell, /<MenuPersonne /);
  assert.doesNotMatch(shell, /coque-sec-head/);
  for (const f of ['client/src/pages/Temps.tsx', 'client/src/pages/Pointages.tsx']) assert.match(readFileSync(f, 'utf8'), /<OngletsMesTemps actif=/);
});
