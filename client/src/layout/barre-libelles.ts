// Libellés du réglage de la barre latérale (Norma 3.3) : chaînes sources anglaises de la charte (NAV_MODE_LABELS et
// NAV_DELAY_LABELS de norma/charte/ds/Sidebar.tsx, écrit pour Next.js donc non importé ici), français dans COQUE_FR
// (norma/charte/ds/coque-fr.ts), reporté dans i18n/fr.ts.
import type { NavDelayName, NavMode } from '../../../norma/charte/ds/nav-mode.ts';

export const NAV_MODE_LABELS: Record<NavMode, string> = {
  auto: 'Expand on hover',
  open: 'Always expanded',
  rail: 'Always collapsed',
};
export const NAV_DELAY_LABELS: Record<NavDelayName, string> = {
  short: 'Short',
  medium: 'Medium',
  long: 'Long',
};
