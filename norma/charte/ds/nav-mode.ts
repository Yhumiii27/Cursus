// Comportement de la barre latérale (Norma 3.3, charte/COQUE.md § 2 ter). Pur, sans React : lu par le serveur de l'outil
// (prop `nav` d'AppShell, pas de saut au chargement) et par le navigateur. Même modèle que ./theme.ts : une préférence
// par personne, gardée dans un cookie commun à toute la suite.
//   auto : rail d'icônes ; une souris arrêtée sur la barre pendant le délai la déploie par-dessus la page, elle se replie
//          quand la souris la quitte ; un clic direct sur une icône ouvre la page sans déployer (défaut) ;
//   open : toujours déployée (la barre de Norma 2.0, en verre) ;
//   rail : toujours réduite en rail d'icônes.
export type NavMode = 'auto' | 'open' | 'rail';
export const NAV_MODES: readonly NavMode[] = ['auto', 'open', 'rail'];
export const DEFAULT_NAV_MODE: NavMode = 'auto';

/** Délais avant déploiement au survol, en millisecondes : court, moyen (défaut), long. */
export const NAV_DELAYS = { short: 250, medium: 450, long: 800 } as const;
export type NavDelayName = keyof typeof NAV_DELAYS;
export type NavDelay = (typeof NAV_DELAYS)[NavDelayName];
export const DEFAULT_NAV_DELAY: NavDelay = NAV_DELAYS.medium;

export interface NavPref {
  mode: NavMode;
  delay: NavDelay;
}
export const DEFAULT_NAV_PREF: NavPref = { mode: DEFAULT_NAV_MODE, delay: DEFAULT_NAV_DELAY };

/** Même nom dans tous les outils de la suite (écrit et lu). Valeur : `<mode>.<délai>`, ex. `auto.450`. */
export const NAV_COOKIE = 'atrium-nav';

const DELAY_VALUES: readonly number[] = Object.values(NAV_DELAYS);

/** Valeur du cookie → préférence. Mode ou délai inconnu : sa valeur par défaut (l'autre partie est gardée). */
export function navPrefOf(value: string | undefined | null): NavPref {
  const [m, d] = String(value ?? '').trim().split('.');
  const mode = (NAV_MODES as readonly string[]).includes(m) ? (m as NavMode) : DEFAULT_NAV_MODE;
  const n = Number(d);
  const delay = d != null && d !== '' && DELAY_VALUES.includes(n) ? (n as NavDelay) : DEFAULT_NAV_DELAY;
  return { mode, delay };
}

/** Préférence → valeur du cookie. */
export function navPrefValue(pref: NavPref): string {
  return `${pref.mode}.${pref.delay}`;
}

/** Préférence d'après les cookies de la requête. Côté serveur : `navPrefFromCookies((n) => (await cookies()).get(n)?.value)`. */
export function navPrefFromCookies(read: (name: string) => string | undefined | null): NavPref {
  return navPrefOf(read(NAV_COOKIE));
}

/** Même lecture depuis un en-tête `Cookie` brut (`a=1; atrium-nav=rail.250`), ou `document.cookie`. */
export function navPrefFromCookieHeader(header: string | undefined | null): NavPref {
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === NAV_COOKIE) return navPrefOf(part.slice(i + 1));
  }
  return DEFAULT_NAV_PREF;
}

/** Cookie à écrire côté navigateur (un an, tout le site). */
export function navPrefCookie(pref: NavPref): string {
  return `${NAV_COOKIE}=${navPrefValue(navPrefOf(navPrefValue(pref)))}; path=/; max-age=31536000; samesite=lax`;
}

/** La grille réserve la colonne du rail (`.coque.is-rail`) : tout mode sauf « toujours déployée ». */
export function isRail(pref: NavPref): boolean {
  return pref.mode !== 'open';
}

/** La barre est réduite (`.coque-side.is-narrow`) : mode « toujours réduite », ou automatique sans déploiement en cours. */
export function isNarrow(pref: NavPref, peek: boolean): boolean {
  return pref.mode === 'rail' || (pref.mode === 'auto' && !peek);
}
