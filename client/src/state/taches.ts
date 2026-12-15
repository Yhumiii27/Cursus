// Tâches et approbations de la personne dans toute la suite (Norma 2.4, COQUE.md § 2 bis), lues par GET /api/taches :
// pastilles du tronc commun des menus (layout/Shell.tsx), « Mes tâches », « Mes approbations » et l'encart « À traiter »
// de l'accueil. Une lecture partagée par tous les composants abonnés, relancée quand l'instantané change (une action a pu
// ouvrir ou fermer une tâche) ; une lecture impossible garde la précédente et n'affiche rien de plus (jamais une erreur
// de page : la page Mes tâches dit seulement « Matrix : source indisponible » quand le serveur l'a dit).
import { useEffect, useSyncExternalStore } from 'react';
import { baseCounts } from '../../../norma/charte/ds/task-rules.ts';
import { api, type TachesLues } from '../api.ts';

let courant: TachesLues | null = null;
let cle: unknown = null;
const abonnes = new Set<() => void>();
const prevenir = () => { for (const f of abonnes) f(); };

/** Pose les tâches lues (et prévient les abonnés) ; null : aucune lecture (déconnexion). */
export function poserTaches(t: TachesLues | null) {
  courant = t;
  prevenir();
}

/** Lit les tâches pour l'état `pour` (l'instantané reçu) ; une seule lecture par état. */
export async function lireTaches(pour: unknown, lire: () => Promise<TachesLues> = api.taches): Promise<void> {
  if (pour === cle) return;
  cle = pour;
  try {
    const t = await lire();
    if (cle === pour) poserTaches(t);
  } catch {
    // Lecture impossible (réseau, session) : la précédente reste.
  }
}

/** Oublie la lecture (déconnexion, tests). */
export function oublierTaches() { cle = null; courant = null; prevenir(); }

const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
const lu = () => courant;

/** Tâches de la personne (null tant qu'elles ne sont pas lues), relues quand `pour` (l'instantané) change. */
export function useTaches(pour: unknown): TachesLues | null {
  const t = useSyncExternalStore(abonner, lu, lu);
  // Sans instantané (déconnexion) : rien de la personne précédente ne reste.
  useEffect(() => { if (pour) void lireTaches(pour); else if (cle !== null || courant) oublierTaches(); }, [pour]);
  return t;
}

/** Pastilles du tronc commun : tâches et approbations ouvertes, chacune comptée une fois. */
export const comptesTaches = (t: TachesLues | null) => (t ? baseCounts(t.lignes) : { tasks: 0, approvals: 0 });
