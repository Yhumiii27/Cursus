'use client';
// Coque commune (Norma 2.0, charte/COQUE.md § 1 et § 8) : grille barre latérale | contenu, lien d'évitement, état du tiroir
// (≤ 1024 px) et barre supérieure. Classes de charte/coque.css. Reprise de Keystone (app/(app)/layout.tsx, nav-toggle.tsx,
// sidebar.tsx : tiroir, inertie de la page, Échap, retour du focus). Norma 3.3 : préférence de la barre latérale (rail,
// survol, toujours déployée ; ./nav-mode.ts, cookie `atrium-nav`) et déploiement au survol, partagés par le contexte.
import { List } from '@phosphor-icons/react/dist/ssr';
import type { Icon } from '@phosphor-icons/react';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useI18n } from '@/i18n/client';
import { cx } from './cx';
import { DEFAULT_NAV_PREF, NAV_COOKIE, isRail, navPrefCookie, navPrefFromCookieHeader, navPrefOf, navPrefValue, type NavPref } from './nav-mode';

/** Media query of the compact layout (sidebar as a drawer, top bar). Same value as coque.css. */
export const COMPACT_MEDIA = '(max-width: 1024px)';
export const SIDEBAR_ID = 'coque-sidebar';
export const NAV_TOGGLE_ID = 'coque-nav-toggle';
export const MAIN_ID = 'main-content';

interface CoqueState {
  navOpen: boolean;
  setNavOpen: (open: boolean) => void;
  /** Closes the drawer; `focusToggle` gives the focus back to the menu button (Escape, backdrop, close button). */
  closeNav: (focusToggle?: boolean) => void;
  /** Sidebar behaviour chosen by the person (Norma 3.3): auto (rail, expands on hover), open, rail. */
  navPref: NavPref;
  /** Changes the preference and writes the suite's `atrium-nav` cookie. */
  setNavPref: (pref: NavPref) => void;
  /** The rail is expanded over the page (auto mode: pointer resting on it, or keyboard focus inside). */
  peek: boolean;
  setPeek: (peek: boolean) => void;
}

const CoqueCtx = createContext<CoqueState>({
  navOpen: false,
  setNavOpen: () => {},
  closeNav: () => {},
  navPref: DEFAULT_NAV_PREF,
  setNavPref: () => {},
  peek: false,
  setPeek: () => {},
});

// The preference lives in the cookie: read with useSyncExternalStore (server value first, no mismatch), and an event of
// the same name tells every reader when it changes.
const subscribeNav = (onChange: () => void) => {
  document.addEventListener(NAV_COOKIE, onChange);
  return () => document.removeEventListener(NAV_COOKIE, onChange);
};
const navSnapshot = () => navPrefValue(navPrefFromCookieHeader(document.cookie));

/** Drawer state and sidebar behaviour of the shell (read by Sidebar, NavEntry and MobileTopBar). */
export const useCoque = () => useContext(CoqueCtx);

export interface AppShellProps {
  /** `<Sidebar>` of the tool. */
  sidebar: ReactNode;
  /** `<MobileTopBar>` (shown ≤ 1024 px only, first element of <main>). */
  topbar: ReactNode;
  /** Toast viewport or other live regions, rendered after the grid. */
  after?: ReactNode;
  className?: string;
  /**
   * Sidebar behaviour read by the tool's server from the `atrium-nav` cookie (`navPrefFromCookies` of ./nav-mode), so the
   * first render already has the right width. Optional: without it the browser reads the cookie after the first render.
   */
  nav?: NavPref;
  children: ReactNode;
}

export function AppShell({ sidebar, topbar, after, className, nav, children }: AppShellProps) {
  const { t } = useI18n();
  const [navOpen, setNavOpen] = useState(false);
  const serverNav = navPrefValue(nav ?? DEFAULT_NAV_PREF);
  const navValue = useSyncExternalStore(subscribeNav, navSnapshot, () => serverNav);
  const navPref = useMemo(() => navPrefOf(navValue), [navValue]);
  const [peek, setPeek] = useState(false);
  const returnFocus = useRef(false);
  const state = useMemo<CoqueState>(
    () => ({
      navOpen,
      setNavOpen,
      closeNav: (focusToggle = false) => {
        returnFocus.current = focusToggle;
        setNavOpen(false);
      },
      navPref,
      setNavPref: (pref: NavPref) => {
        document.cookie = navPrefCookie(pref);
        setPeek(false);
        document.dispatchEvent(new Event(NAV_COOKIE));
      },
      peek,
      setPeek,
    }),
    [navOpen, navPref, peek],
  );

  // Drawer open in the compact layout: the page behind is inert, Escape closes it, widening the window closes it.
  useEffect(() => {
    if (!navOpen) return;
    const media = window.matchMedia(COMPACT_MEDIA);
    if (!media.matches) return;
    const main = document.getElementById(MAIN_ID);
    if (main) main.inert = true;
    document.getElementById(SIDEBAR_ID)?.querySelector<HTMLElement>('.coque-side-close')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      returnFocus.current = true;
      setNavOpen(false);
    };
    const onMedia = () => {
      if (!media.matches) setNavOpen(false);
    };
    document.addEventListener('keydown', onKey);
    media.addEventListener('change', onMedia);
    return () => {
      document.removeEventListener('keydown', onKey);
      media.removeEventListener('change', onMedia);
      if (main) main.inert = false;
      if (returnFocus.current) document.getElementById(NAV_TOGGLE_ID)?.focus();
      returnFocus.current = false;
    };
  }, [navOpen]);

  return (
    <CoqueCtx.Provider value={state}>
      <a href={`#${MAIN_ID}`} className="coque-skip">
        {t('Skip to main content')}
      </a>
      <div className={cx('coque', isRail(navPref) && 'is-rail', className)}>
        {sidebar}
        <main id={MAIN_ID} tabIndex={-1} className="coque-main">
          {topbar}
          {children}
        </main>
      </div>
      {after}
    </CoqueCtx.Provider>
  );
}

export interface MobileTopBarProps {
  /** Tool name (a proper noun, not translated). */
  name: string;
  /** The tool's logo (Norma 2.3.0): `<ToolLogo code="…" size={20} />`. Preferred over `icon`. */
  logo?: ReactNode;
  /** Former brand glyph, used when there is no `logo`. */
  icon?: Icon;
  /** Optional tools before the language / display pair (e.g. the bell). */
  tools?: ReactNode;
  /** `<PrefsStack>` — always the last element, at the right end of the top bar. */
  prefs: ReactNode;
}

/** Top bar of the compact layout (≤ 1024 px): menu button · tool name · … · tools · language / display pair. */
export function MobileTopBar({ name, logo, icon: I, tools, prefs }: MobileTopBarProps) {
  const { t } = useI18n();
  const { navOpen, setNavOpen } = useCoque();
  return (
    <div className="coque-topbar" data-print-hide>
      <button
        id={NAV_TOGGLE_ID}
        type="button"
        className="btn btn-secondary coque-menu-btn"
        aria-controls={SIDEBAR_ID}
        aria-expanded={navOpen}
        onClick={() => setNavOpen(!navOpen)}
      >
        <List size={18} aria-hidden />
        <span>{t('Menu')}</span>
      </button>
      <span className="coque-topbar-brand">
        {logo ? <span className="coque-topbar-mark">{logo}</span> : I && <I size={15} className="coque-topbar-logo" aria-hidden />}
        {name}
      </span>
      <div className="coque-topbar-tools">
        {tools}
        {prefs}
      </div>
    </div>
  );
}
