// Barre latérale en verre de Norma 3.3 (COQUE.md § 2 ter) dans le client, sous node --test : réglage de la personne lu
// dans le cookie commun `atrium-nav` au premier rendu (pas de saut), rail d'icônes (`is-rail`, `is-narrow`), déploiement
// après un arrêt du pointeur pendant le délai, repli à la sortie, clic direct sans déploiement, focus clavier et Échap
// (layout/barre.ts) ; libellés du réglage traduits par le français de Norma (COQUE_FR) ; branchement dans la coque.
import { afterEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

await import('./outils/rendu.ts');
const { act, cleanup, fireEvent, render } = await import('@testing-library/react');
const { createElement } = await import('react');
const { useBarre } = await import('../client/src/layout/barre.ts');
const { NAV_DELAY_LABELS, NAV_MODE_LABELS } = await import('../client/src/layout/barre-libelles.ts');
const { COQUE_FR } = await import('../norma/charte/ds/coque-fr.ts');
const { NAV_COOKIE } = await import('../norma/charte/ds/nav-mode.ts');
const { enFrancais } = await import('../client/src/i18n/traduire.ts');
const { enFrancaisCharte } = await import('../client/src/i18n/charte.ts');

const lire = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const poserCookie = (v: string | null) => { document.cookie = v == null ? `${NAV_COOKIE}=; path=/; max-age=0` : `${NAV_COOKIE}=${v}; path=/`; };
afterEach(() => { cleanup(); poserCookie(null); mock.timers.reset(); });

/** Banc : une coque et une barre portant les classes et les gestionnaires de useBarre. */
function Banc() {
  const b = useBarre();
  return createElement('div', { className: `coque${b.rail ? ' is-rail' : ''}`, 'data-testid': 'coque' },
    createElement('aside', { className: `coque-side${b.etroite ? ' is-narrow' : ''}`, 'data-testid': 'barre', ...b.evenements },
      createElement('a', { href: '/temps', className: 'coque-entry' }, 'Temps'),
      createElement('button', { type: 'button', onClick: () => b.choisir({ mode: 'open', delay: b.pref.delay }) }, 'épingler')));
}
const monter = () => {
  const r = render(createElement(Banc));
  return { coque: r.getByTestId('coque'), barre: r.getByTestId('barre'), lien: r.getByText('Temps'), epingle: r.getByText('épingler') };
};
const souris = { pointerType: 'mouse' };

test('premier rendu : réglage lu dans le cookie atrium-nav ; défaut automatique au survol, en rail', () => {
  let { coque, barre } = monter();
  assert.ok(coque.classList.contains('is-rail') && barre.classList.contains('is-narrow'), 'défaut : rail réduit');
  cleanup();
  poserCookie('open.450');
  ({ coque, barre } = monter());
  assert.ok(!coque.classList.contains('is-rail') && !barre.classList.contains('is-narrow'), 'toujours déployé dès le premier rendu');
  cleanup();
  poserCookie('rail.250');
  ({ coque, barre } = monter());
  assert.ok(coque.classList.contains('is-rail') && barre.classList.contains('is-narrow'));
});

test('survol arrêté pendant le délai → déployée ; sortie → repliée ; « toujours réduit » ne se déploie jamais', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  poserCookie('auto.250');
  const { barre } = monter();
  fireEvent.pointerEnter(barre, souris);
  act(() => mock.timers.tick(200));
  assert.ok(barre.classList.contains('is-narrow'), 'avant le délai : encore réduite');
  act(() => mock.timers.tick(60));
  assert.ok(!barre.classList.contains('is-narrow'), 'après le délai : déployée');
  fireEvent.pointerLeave(barre);
  assert.ok(barre.classList.contains('is-narrow'), 'sortie : repliée');
  cleanup();
  poserCookie('rail.250');
  const r = monter();
  fireEvent.pointerEnter(r.barre, souris);
  act(() => mock.timers.tick(1000));
  assert.ok(r.barre.classList.contains('is-narrow'));
});

test('clic direct sur une icône : pas de déploiement avant que la souris quitte la barre ; toucher : jamais de survol', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { barre, lien } = monter();
  fireEvent.pointerEnter(barre, souris);
  act(() => mock.timers.tick(100));
  fireEvent.pointerDown(lien, souris);
  fireEvent.focus(lien);
  act(() => mock.timers.tick(1000));
  assert.ok(barre.classList.contains('is-narrow'), 'appui sur le lien : l’attente est annulée');
  fireEvent.pointerEnter(barre, souris);
  act(() => mock.timers.tick(1000));
  assert.ok(barre.classList.contains('is-narrow'), 'toujours rien tant que la souris n’est pas sortie');
  fireEvent.pointerLeave(barre);
  fireEvent.pointerEnter(barre, { pointerType: 'touch' });
  act(() => mock.timers.tick(1000));
  assert.ok(barre.classList.contains('is-narrow'), 'toucher');
});

test('Échap replie la barre déployée ; le réglage écrit le cookie commun et replie', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { coque, barre, epingle } = monter();
  fireEvent.pointerEnter(barre, souris);
  act(() => mock.timers.tick(450));
  assert.ok(!barre.classList.contains('is-narrow'));
  fireEvent.keyDown(barre, { key: 'Escape' });
  assert.ok(barre.classList.contains('is-narrow'));
  fireEvent.click(epingle);
  assert.match(document.cookie, /atrium-nav=open\.450/);
  assert.ok(!coque.classList.contains('is-rail') && !barre.classList.contains('is-narrow'));
});

test('libellés du réglage : ceux de la charte, en français de Norma (COQUE_FR) pour la coque comme pour ses composants', () => {
  // Mêmes libellés que la barre de la charte (Sidebar.tsx, écrit pour Next.js : lu comme texte).
  const charte = lire('norma/charte/ds/Sidebar.tsx');
  for (const [k, v] of [...Object.entries(NAV_MODE_LABELS), ...Object.entries(NAV_DELAY_LABELS)]) assert.ok(charte.includes(`${k}: '${v}',`), `${k}: ${v}`);
  for (const [en, fr] of Object.entries(COQUE_FR)) {
    assert.equal(enFrancais(en), fr, en);
    assert.equal(enFrancaisCharte(en), fr, en);
  }
  for (const l of ['Menu behaviour', 'Delay before expanding', ...Object.values(NAV_MODE_LABELS), ...Object.values(NAV_DELAY_LABELS)]) {
    assert.ok(Object.hasOwn(COQUE_FR, l), l);
  }
});

test('coque : `is-rail` sur .coque, `is-narrow` sur la barre hors tiroir, épingle .coque-pin et son menu, infobulle du rail', () => {
  const shell = lire('client/src/layout/Shell.tsx');
  assert.match(shell, /coque app\$\{barre\.rail \? ' is-rail' : ''\}/);
  // Norma 3.4 : ni dans le tiroir ouvert ni sur un écran de tiroir (≤ 1024 px), où les sections sont un accordéon.
  assert.match(shell, /const rail = verre\.etroite && !ouvert && !tiroirEcran;/);
  assert.match(shell, /\{\.\.\.verre\.evenements\}/);
  assert.match(shell, /triggerClassName="btn btn-ghost btn-icon coque-pin"/);
  assert.match(shell, /anchorClassName="coque-pin-anchor"/);
  assert.match(shell, /title=\{rail \? label : undefined\}/);
});
