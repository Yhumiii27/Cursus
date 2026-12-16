// Français des chaînes de la coque commune : barre latérale, tiroir et réglage du comportement de la barre (Norma 3.3).
// Chaque outil reporte ces entrées dans son dictionnaire français (une clé n'a qu'une traduction : un conflit avec une clé
// déjà prise se signale dans Norma). Contrôlé par test/coque-verre.test.mjs : chaque chaîne source de AppShell.tsx, de
// Sidebar.tsx et de RailNav.tsx y a son entrée.
export const COQUE_FR: Readonly<Record<string, string>> = {
  // Coque (Norma 2.0)
  'Skip to main content': 'Aller au contenu principal',
  Menu: 'Menu',
  'Main menu': 'Menu principal',
  'Close menu': 'Fermer le menu',
  'Go to a page…': 'Aller à une page…',
  'No page matches': 'Aucune page ne correspond',
  // Comportement de la barre latérale (Norma 3.3, ./nav-mode.ts)
  'Menu behaviour': 'Comportement du menu',
  'Expand on hover': 'Automatique au survol',
  'Always expanded': 'Toujours déployé',
  'Always collapsed': 'Toujours réduit',
  'Delay before expanding': 'Délai avant déploiement',
  Short: 'Court',
  Medium: 'Moyen',
  Long: 'Long',
  // Barre à un niveau (Norma 3.4, ./RailNav.tsx)
  'Menu sections': 'Sections du menu',
};
