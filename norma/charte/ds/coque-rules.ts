// Règles pures de la coque (Norma 2.0), sans import : testées par test/coque.test.mjs (Node retire les types).

/** Buttons shown in the page header before the « Actions » menu takes over (COQUE.md § 3.3). */
export const MAX_HEADER_BUTTONS = 3;

/** Which actions stay buttons and which go in the menu. The primary is always a button, the rightmost one. */
export function splitActions<T>(actions: T[], primary: T | null, max = MAX_HEADER_BUTTONS): { menu: T[]; buttons: T[] } {
  const all = primary == null ? actions : [...actions, primary];
  if (all.length <= max) return { menu: [], buttons: all };
  return primary == null ? { menu: actions.slice(0, -1), buttons: actions.slice(-1) } : { menu: actions, buttons: [primary] };
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Pages whose label or section contains every word of the query (accents and case ignored) — the ⌘K page search. */
export function matchPages<P extends { label: string; section?: string }>(pages: P[], query: string): P[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return pages.filter((p) => {
    const hay = fold(`${p.label} ${p.section ?? ''}`);
    return words.every((w) => hay.includes(w));
  });
}

// ── Barre à un niveau (Norma 3.4, COQUE.md § 2 quater) ────────────────────────────────────────────────────────────────

/** Rows the rail may hold so that it fits a 1366 × 768 screen without scrolling (owner's answer Q3, 16 Dec 2026). */
export const RAIL_MAX_ROWS = 12;

export interface RailShape {
  /** Entries of the common block (3 to 5, BaseNav). */
  base: number;
  /** One icon per section (5 at most). */
  sections: number;
  /** Selector rows kept in the rail (site of Vigie…), 0 by default. */
  selectors?: number;
}

/** Rows of the rail: common block + one per section + selectors + the person in the footer. */
export function railRows({ base, sections, selectors = 0 }: RailShape): number {
  return base + sections + selectors + 1;
}

/** Why a rail does not follow § 2 quater, or null: at most 5 sections and RAIL_MAX_ROWS rows. */
export function railProblem(shape: RailShape, max = RAIL_MAX_ROWS): string | null {
  if (shape.sections > 5) return `${shape.sections} sections (5 at most)`;
  const rows = railRows(shape);
  return rows > max ? `${rows} rows (${max} at most)` : null;
}

export interface ObjectTab {
  href: string;
  /** Translated label. */
  label: string;
  badge?: string | number | null;
}
export interface ObjectTabGroup {
  /** Translated label of the group (omitted when the object has a single group). */
  label?: string;
  pages: ObjectTab[];
}

const pathOf = (href: string) => href.split(/[?#]/)[0].replace(/\/+$/, '') || '/';

/**
 * Group and page of the object tabs matching the current path: the page whose href is the longest prefix of the path
 * (`/capex/X/budget/lines` → « Budget »), else the first page of the first group.
 */
export function activeObjectTab(groups: ObjectTabGroup[], pathname: string): { group: number; page: number } {
  const path = pathOf(pathname);
  let best = { group: 0, page: 0, len: -1 };
  groups.forEach((g, gi) =>
    g.pages.forEach((p, pi) => {
      const h = pathOf(p.href);
      if ((path === h || path.startsWith(h === '/' ? '/' : `${h}/`)) && h.length > best.len) best = { group: gi, page: pi, len: h.length };
    }),
  );
  return { group: best.group, page: best.len < 0 ? 0 : best.page };
}
