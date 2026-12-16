'use client';
// Barre à un niveau (Norma 3.4, charte/COQUE.md § 2 quater), validée par le propriétaire le 16 décembre 2026 (réponses par
// défaut Q1 à Q5 de la proposition « Menus de la barre latérale ») : après le tronc commun, une icône par section ; barre
// réduite, l'icône ouvre un volet à côté du rail (clic ; arrêt de la souris en mode « toujours réduite ») ; barre déployée,
// les sections s'ouvrent en accordéon, une seule à la fois. Les pages d'un objet (projet, CAPEX, installation) ne sont pas
// dans la barre : une seule icône, puis les onglets `ObjectTabs` en haut de la page. Classes de charte/coque.css.
import { CaretRight } from '@phosphor-icons/react/dist/ssr';
import type { Icon } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n/client';
import { COMPACT_MEDIA, SIDEBAR_ID, useCoque } from './AppShell';
import { cx } from './cx';
import { activeObjectTab, type ObjectTabGroup } from './coque-rules';
import { NAV_DELAYS, isNarrow } from './nav-mode';

interface RailState {
  /** Section open in the expanded bar (accordion); undefined = the section of the current page. */
  open: string | null | undefined;
  setOpen: (key: string | null) => void;
  /** Section whose flyout is shown beside the rail. */
  fly: string | null;
  setFly: (key: string | null) => void;
}
const RailCtx = createContext<RailState>({ open: undefined, setOpen: () => {}, fly: null, setFly: () => {} });

const subscribeCompact = (onChange: () => void) => {
  const m = window.matchMedia(COMPACT_MEDIA);
  m.addEventListener('change', onChange);
  return () => m.removeEventListener('change', onChange);
};
/** The drawer layout (≤ 1024 px): sections are an accordion there, never a flyout. */
function useCompact() {
  return useSyncExternalStore(subscribeCompact, () => window.matchMedia(COMPACT_MEDIA).matches, () => false);
}

/** The sections of the bar, after `BaseNav`: one `RailSection` each (5 at most, COQUE.md § 2 quater). */
export function RailSections({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const path = usePathname();
  const [state, setState] = useState<{ path: string | null; open: string | null | undefined }>({ path, open: undefined });
  const [fly, setFly] = useState<string | null>(null);
  // A new page opens its own section again (the person's last toggle only lasts on the page where it was made).
  const open = state.path === path ? state.open : undefined;
  return (
    <RailCtx.Provider value={{ open, setOpen: (key) => setState({ path, open: key }), fly, setFly }}>
      <nav className="coque-nav coque-rail-secs" aria-label={t('Menu sections')}>
        {children}
      </nav>
    </RailCtx.Provider>
  );
}

export interface RailSectionProps {
  /** Translated label. */
  label: string;
  /** Phosphor icon of the section (required: the rail shows only icons). */
  icon: Icon;
  /** The current page belongs to this section. */
  active?: boolean;
  /** Count or short text for the whole section (a dot in the rail). */
  badge?: ReactNode;
  /** Shown before the entries, in the accordion and in the flyout: a selector (subsidiary of Arche…), typed text as is. */
  before?: ReactNode;
  /** `<NavEntry item>` of the section. */
  children: ReactNode;
}

/**
 * One section of the one-level bar. Expanded bar: a row with icon, label and caret, the entries below when open (one
 * section at a time, the current one by default). Collapsed rail (> 1024 px): the icon alone; a click — or, in « always
 * collapsed », the pointer resting on it (short delay) — opens the flyout beside the rail; leaving it, Escape, a click
 * outside or a followed link closes it.
 */
export function RailSection({ label, icon: I, active, badge, before, children }: RailSectionProps) {
  const ctx = useContext(RailCtx);
  const { navPref, peek, closeNav } = useCoque();
  const compact = useCompact();
  const narrow = !compact && isNarrow(navPref, peek);
  const key = label;
  const expanded = ctx.open === undefined ? !!active : ctx.open === key;
  const flying = narrow && ctx.fly === key;
  const id = useId();
  const head = useRef<HTMLButtonElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Held in state, not a ref: the flyout reads it while rendering (react-hooks/refs).
  const [byKeyboard, setByKeyboard] = useState(false);

  const clear = () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  };
  useEffect(() => clear, []);
  // The bar expanded (hover, keyboard) or the layout changed: no flyout left behind.
  useEffect(() => {
    if (!narrow && ctx.fly === key) ctx.setFly(null);
  }, [narrow, ctx, key]);

  const show = (keyboard = false) => {
    clear();
    setByKeyboard(keyboard);
    ctx.setFly(key);
  };
  const hide = (focusHead = false) => {
    clear();
    if (ctx.fly === key) ctx.setFly(null);
    if (focusHead) head.current?.focus();
  };
  const hideSoon = () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => ctx.fly === key && ctx.setFly(null), 220);
  };

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (narrow) {
      if (flying) hide();
      else show(e.detail === 0);
      return;
    }
    ctx.setOpen(expanded ? null : key);
  };
  const onPointerEnter = () => {
    if (!narrow) return;
    clearTimeout(closeTimer.current);
    // « Always collapsed »: a short stop on the icon opens the flyout. In « auto » the stop expands the whole bar instead.
    if (navPref.mode === 'rail' && !flying) openTimer.current = setTimeout(() => ctx.setFly(key), NAV_DELAYS.short);
  };

  return (
    <div className={cx('coque-rail-sec', expanded && !narrow && 'is-expanded')}>
      <button
        ref={head}
        type="button"
        className={cx('coque-entry coque-rail-head', active && 'is-on')}
        aria-expanded={narrow ? flying : expanded}
        aria-controls={narrow ? (flying ? id : undefined) : id}
        title={narrow ? label : undefined}
        onClick={onClick}
        onPointerEnter={onPointerEnter}
        onPointerLeave={() => narrow && (flying ? hideSoon() : clearTimeout(openTimer.current))}
      >
        <I size={16} className="coque-entry-icon" aria-hidden />
        <span className="coque-entry-label">{label}</span>
        {badge != null && badge !== '' && <span className="coque-badge">{badge}</span>}
        <CaretRight size={11} className="coque-rail-caret" aria-hidden />
      </button>
      {!narrow && expanded && (
        <div className="coque-rail-items" id={id}>
          {before}
          {children}
        </div>
      )}
      {flying && (
        <Flyout id={id} label={label} anchor={head} keyboard={byKeyboard} onEnter={() => clearTimeout(closeTimer.current)} onLeave={hideSoon} onClose={hide} onFollow={() => { hide(); closeNav(); }}>
          {before}
          {children}
        </Flyout>
      )}
    </div>
  );
}

interface FlyoutProps {
  id: string;
  label: string;
  anchor: RefObject<HTMLButtonElement | null>;
  keyboard: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onClose: (focusHead?: boolean) => void;
  onFollow: () => void;
  children: ReactNode;
}

/** The section's pages beside the rail (rendered in <body>: the glass panel would clip it). */
function Flyout({ id, label, anchor, keyboard, onEnter, onLeave, onClose, onFollow, children }: FlyoutProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const side = document.getElementById(SIDEBAR_ID)?.getBoundingClientRect();
      const h = ref.current?.offsetHeight ?? 0;
      if (!a) return;
      const gap = 8;
      const top = Math.max(gap, Math.min(a.top - 10, window.innerHeight - h - gap));
      setPos({ top, left: (side?.right ?? a.right) + gap });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor]);

  useEffect(() => {
    if (keyboard) ref.current?.querySelector<HTMLElement>('a, button, input, select')?.focus();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor.current?.contains(t)) onClose();
    };
    // Escape closes it wherever the focus is (opened by the mouse, the focus stays on the icon or on the page).
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onClose(!!ref.current?.contains(document.activeElement) || document.activeElement === anchor.current);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [keyboard, anchor, onClose]);
  // Tab past the last page (or Shift+Tab before the first): back to the section's icon in the rail.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget as Node | null;
    if (next && (ref.current?.contains(next) || anchor.current?.contains(next))) return;
    onClose(!next || next === document.body);
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('a[href]')) onFollow();
  };

  return createPortal(
    <div
      ref={ref}
      id={id}
      className="coque-flyout"
      role="group"
      aria-label={label}
      style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden' }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onBlur={onBlur}
      onClick={onClick}
    >
      <div className="coque-flyout-title">{label}</div>
      <div className="coque-nav">{children}</div>
    </div>,
    document.body,
  );
}

export interface ObjectTabsProps {
  /** Translated name of the tab list, e.g. « Pages du projet ». */
  label: string;
  /** Groups of pages of the object; a single group shows one row. */
  groups: ObjectTabGroup[];
  /** Current path (default: `usePathname()`). */
  pathname?: string;
}

/**
 * The pages of one object (Keystone project, Arche CAPEX, Crucible facility, Ingenium project) as tabs at the top of the
 * page, under the page header (COQUE.md § 2 quater): a row of groups, then the pages of the current group. The object's
 * selector stays in the page header.
 */
export function ObjectTabs({ label, groups, pathname }: ObjectTabsProps) {
  const current = usePathname();
  const pages = groups.filter((g) => g.pages.length);
  if (!pages.length) return null;
  const on = activeObjectTab(pages, pathname ?? current ?? '/');
  const group = pages[on.group];
  return (
    <nav className="coque-objtabs" aria-label={label}>
      {pages.length > 1 && (
        <div className="coque-objtabs-groups">
          {pages.map((g, i) => (
            <Link key={g.label ?? i} href={g.pages[0].href} className="coque-objtabs-group" aria-current={i === on.group ? 'true' : undefined}>
              {g.label}
            </Link>
          ))}
        </div>
      )}
      <div className="coque-seg is-wrap coque-objtabs-pages">
        {group.pages.map((p, i) => (
          <Link key={p.href} href={p.href} className="coque-seg-opt" aria-current={i === on.page ? 'page' : undefined}>
            {p.label}
            {p.badge != null && p.badge !== '' && <span className="coque-seg-count">{p.badge}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}
