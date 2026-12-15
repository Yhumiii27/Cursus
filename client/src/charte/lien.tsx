// `next/link` des composants de la charte de Norma repris par le client (Vite + React, sans Next.js) : Vite et TypeScript
// résolvent ce nom vers ce fichier (vite.config.ts, tsconfig.json, tests/outils/rendu.ts). Un lien interne change
// l'adresse sans recharger la page et prévient le magasin (événement `popstate`, qu'il écoute déjà pour Précédent /
// Suivant) ; un lien vers un autre site, ou ouvert dans un nouvel onglet (Ctrl, ⌘, Maj, clic du milieu), reste un lien ordinaire.
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';

export interface LienProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  /** Accepté pour la compatibilité avec `next/link`, sans effet. */
  scroll?: boolean;
  prefetch?: boolean;
  children?: ReactNode;
}

/** Le clic change seulement l'adresse de la page (même origine, sans touche de modification, sans `target`). */
export function naviguerSurPlace(e: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'defaultPrevented'>, href: string, target?: string): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (target && target !== '_self')) return false;
  const u = new URL(href, location.href);
  return u.origin === location.origin;
}

export default function Lien({ href, scroll: _scroll, prefetch: _prefetch, onClick, children, ...rest }: LienProps) {
  return (
    <a href={href} {...rest} onClick={e => {
      onClick?.(e);
      if (!naviguerSurPlace(e, href, rest.target)) return;
      e.preventDefault();
      const u = new URL(href, location.href);
      history.pushState(null, '', u.pathname + u.search + u.hash);
      dispatchEvent(new PopStateEvent('popstate'));
    }}>{children}</a>
  );
}
