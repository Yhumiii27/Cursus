// Traduction des composants de la charte de Norma repris tels quels par le client (Norma 2.4 : « Mes tâches », « Mes
// approbations », norma/charte/ds/MyTasks.tsx, MyApprovals.tsx, TaskParts.tsx). Ils importent `useI18n` de `@/i18n/client`,
// module de leurs outils en Next.js : Vite et TypeScript résolvent ce nom vers ce fichier (vite.config.ts, tsconfig.json,
// tests/outils/rendu.ts). Leurs chaînes se traduisent d'abord par le français de Norma (`TACHES_FR`, norma/charte/ds/taches-fr.ts),
// pour qu'ils se lisent comme dans les autres outils (et `COQUE_FR`, coque de Norma 3.3), puis par le dictionnaire de Cursus : trois chaînes anglaises y ont déjà
// une autre traduction propre à Cursus (« Calendar » : Agenda, « Approve » : Valider, « Documents » : Pièces), que les
// écrans de Cursus gardent.
import { COQUE_FR } from '../../../norma/charte/ds/coque-fr.ts';
import { TACHES_FR } from '../../../norma/charte/ds/taches-fr.ts';
import { useLangue, type Lang, type T } from './langue.ts';
import { enFrancais, sansContexte } from './traduire.ts';

/** Français d'une chaîne des composants de la charte : celui de Norma, sinon celui de Cursus. */
export const enFrancaisCharte = (s: string): string =>
  Object.hasOwn(TACHES_FR, s) ? TACHES_FR[s] : Object.hasOwn(COQUE_FR, s) ? COQUE_FR[s] : enFrancais(s);

/** Traducteur des composants de la charte pour une langue. */
export const tCharte = (lang: Lang): T => (lang === 'fr' ? enFrancaisCharte : sansContexte);

/** `useI18n` attendu par les composants de la charte : langue affichée et traducteur, rendu de nouveau au changement. */
export function useI18n(): { lang: Lang; t: T } {
  const { lang } = useLangue();
  return { lang, t: tCharte(lang) };
}
