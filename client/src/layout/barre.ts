// Barre latérale en verre, rail d'icônes et déploiement au survol (Norma 3.3, norma/charte/COQUE.md § 2 ter ; au-delà de
// 1024 px seulement, le tiroir ne change pas). Cursus n'utilise pas AppShell / Sidebar de la charte (écrits pour Next.js) :
// ce module reprend leur comportement sur les règles pures de la charte (norma/charte/ds/nav-mode.ts) et le même cookie
// commun à la suite, `atrium-nav` (mode et délai choisis par la personne, valables dans tous les outils).
// - mode « auto » (défaut) : rail d'icônes ; souris arrêtée sur la barre pendant le délai (250, 450 ou 800 ms) → barre
//   déployée par-dessus la page ; souris sortie → repliée ; appui sur un lien → page ouverte sans déploiement (rien ne se
//   déploie avant que la souris quitte la barre) ; focus clavier → déployée, focus sorti ou Échap → repliée ; toucher :
//   jamais de survol ;
// - « open » : toujours déployée ; « rail » : toujours réduite.
// Pas de saut au premier rendu : Cursus est rendu dans le navigateur seulement, le cookie est lu au premier rendu même
// (useSyncExternalStore), avant la première peinture de la coque.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import {
  NAV_COOKIE, isNarrow, isRail, navPrefCookie, navPrefFromCookieHeader, navPrefOf, navPrefValue, type NavPref,
} from '../../../norma/charte/ds/nav-mode.ts';

// Un événement du nom du cookie prévient chaque lecteur d'un changement (comme AppShell de la charte).
const abonner = (changer: () => void) => {
  document.addEventListener(NAV_COOKIE, changer);
  return () => document.removeEventListener(NAV_COOKIE, changer);
};
const lire = () => navPrefValue(navPrefFromCookieHeader(document.cookie));

/** Préférence de la personne (cookie `atrium-nav`), relue à chaque changement. */
export function usePreferenceBarre(): [NavPref, (p: NavPref) => void] {
  const valeur = useSyncExternalStore(abonner, lire, lire);
  const pref = navPrefOf(valeur);
  const changer = useCallback((p: NavPref) => {
    document.cookie = navPrefCookie(p);
    document.dispatchEvent(new Event(NAV_COOKIE));
  }, []);
  return [pref, changer];
}

export interface Barre {
  pref: NavPref;
  /** Change le réglage (cookie commun) et replie la barre. */
  choisir: (p: NavPref) => void;
  /** `.coque.is-rail` : la grille réserve la colonne du rail. */
  rail: boolean;
  /** `.coque-side.is-narrow` : la barre est réduite (le menu du réglage ouvert la garde déployée). */
  etroite: boolean;
  menuOuvert: boolean;
  setMenuOuvert: (o: boolean) => void;
  /** Gestionnaires à poser sur la barre latérale (`<aside>`). */
  evenements: {
    onPointerEnter: (e: PointerEvent<HTMLElement>) => void;
    onPointerLeave: () => void;
    onPointerDown: (e: PointerEvent<HTMLElement>) => void;
    onFocus: (e: FocusEvent<HTMLElement>) => void;
    onBlur: (e: FocusEvent<HTMLElement>) => void;
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  };
}

/** État et comportement de la barre latérale (reprise de Sidebar.tsx de la charte). */
export function useBarre(): Barre {
  const [pref, changer] = usePreferenceBarre();
  const [peek, setPeek] = useState(false);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Appui sur un lien (clic direct) : pas de déploiement avant que la souris quitte la barre.
  const appui = useRef(false);
  const auto = pref.mode === 'auto';
  const arreter = () => { clearTimeout(minuteur.current); minuteur.current = undefined; };
  useEffect(() => () => clearTimeout(minuteur.current), []);

  const evenements: Barre['evenements'] = {
    onPointerEnter: e => {
      if (!auto || e.pointerType === 'touch' || appui.current) return;
      arreter();
      minuteur.current = setTimeout(() => setPeek(true), pref.delay);
    },
    onPointerLeave: () => {
      arreter();
      appui.current = false;
      if (auto && !menuOuvert) setPeek(false);
    },
    onPointerDown: e => {
      // Norma 3.4 : l'icône d'une section (volet) et la personne (son menu) comptent comme un lien : rien ne se déploie.
      if (!auto || !(e.target as HTMLElement).closest('a, .coque-rail-head, .coque-user')) return;
      arreter();
      appui.current = true;
    },
    // Focus clavier (et ⌘K sur la recherche) : déploie ; un focus donné par un clic sur un lien, non.
    onFocus: e => {
      if (!auto || appui.current) return;
      let clavier = true;
      try { clavier = (e.target as HTMLElement).matches(':focus-visible'); } catch { /* moteur ancien : clavier */ }
      if (!clavier) return;
      arreter();
      setPeek(true);
    },
    onBlur: e => {
      if (!auto || menuOuvert || e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setPeek(false);
    },
    onKeyDown: e => {
      if (e.key !== 'Escape' || !auto || !peek || menuOuvert || e.defaultPrevented) return;
      arreter();
      setPeek(false);
    },
  };

  return {
    pref,
    choisir: p => { setPeek(false); changer(p); },
    rail: isRail(pref),
    etroite: !menuOuvert && isNarrow(pref, peek),
    menuOuvert,
    setMenuOuvert,
    evenements,
  };
}
