// Tronc commun des menus (Norma 2.4, norma/charte/COQUE.md § 2 bis ; décision du propriétaire du 27 novembre 2026) : premier
// bloc de la barre latérale, juste sous la recherche de pages ⌘K — Accueil, Mes tâches, Mes approbations, puis les deux
// entrées métier de Cursus, Mes temps et Mes absences (modèle `baseNav` de norma/charte/ds/base-nav.ts, rendu par
// layout/Shell.tsx avec les classes de coque.css, `BaseNav` de la charte dépendant de Next.js). Sans React (tests).
// - Accueil : la page d'accueil de l'espace (Mon espace du collaborateur, l'équipe du manager, le tableau de bord du service
//   RH ou la vue initiale réglée) ; « Accueil » de « Mon espace » faisait double emploi et quitte la section.
// - Mes temps, Mes absences : les écrans Temps et Absences, qui quittent leur section « Temps & absences » ; masqués pour un
//   profil de l'espace RH qui ne les ouvre pas (référent HSE, comptabilité). Leurs pastilles les suivent.
// - Mes tâches, Mes approbations : pastilles des tâches et approbations ouvertes de toute la suite (`baseCounts`).
import { CalendarXIcon, CheckSquareIcon, ClockIcon, HouseIcon, StampIcon, type Icon } from '@phosphor-icons/react';
import { baseNav, type BaseIcon } from '../../../norma/charte/ds/base-nav.ts';
import type { View } from '../state/store.tsx';

export interface EntreeTronc { id: string; view: View; label: string; icon: Icon; href: string; badge?: number }

/** Icônes du bloc (noms Phosphor du modèle de Norma). */
const ICONES: Partial<Record<BaseIcon, Icon>> = { House: HouseIcon, CheckSquare: CheckSquareIcon, Stamp: StampIcon, Clock: ClockIcon, CalendarX: CalendarXIcon };

/** Écran de Cursus de chaque entrée (l'accueil : celui de l'espace). */
const VUES: Record<string, View> = { tasks: 'taches', approvals: 'approbations', mytime: 'temps', myleave: 'absences' };
/** Adresses gardées par Cursus (`paths` du modèle). */
const CHEMINS = { home: '/', tasks: '/taches', approvals: '/approbations', mytime: '/temps', myleave: '/absences' };
/** Vues du menu reprises par le tronc : elles quittent leur section (leur pastille passe à l'entrée du tronc). */
export const VUES_REPRISES: Readonly<Record<string, string>> = { portail: 'home', temps: 'mytime', absences: 'myleave' };

/**
 * Entrées du tronc pour un espace : `accueil` (vue d'accueil de l'espace), `vues` (écrans ouverts par l'espace ou le
 * profil), `comptes` (pastilles par entrée : tasks, approvals, home, mytime, myleave).
 */
export function tronc(o: { accueil: View; vues: readonly string[]; comptes?: Partial<Record<string, number>> }): EntreeTronc[] {
  const hidden = [...(o.vues.includes('temps') ? [] : ['mytime']), ...(o.vues.includes('absences') ? [] : ['myleave'])];
  return baseNav('cursus', { paths: CHEMINS, counts: o.comptes, hidden }).map(e => ({
    id: e.id, view: e.id === 'home' ? o.accueil : VUES[e.id], label: e.label, icon: ICONES[e.icon]!, href: e.href, ...(e.badge ? { badge: e.badge } : {}),
  }));
}

/**
 * Sections du menu sans les vues reprises par le tronc, et les pastilles de celles-ci (par entrée du tronc). Une section
 * vidée disparaît.
 */
export function sansReprises<I extends { view: string; badge?: number }>(groupes: readonly [string, I[]][]): { groupes: [string, I[]][]; comptes: Record<string, number> } {
  const comptes: Record<string, number> = {};
  const out: [string, I[]][] = [];
  for (const [g, items] of groupes) {
    const gardes = items.filter(i => {
      const id = VUES_REPRISES[i.view];
      if (!id) return true;
      if (i.badge) comptes[id] = (comptes[id] ?? 0) + i.badge;
      return false;
    });
    if (gardes.length) out.push([g, gardes]);
  }
  return { groupes: out, comptes };
}
