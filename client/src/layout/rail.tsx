// Barre à un niveau (Norma 3.4, norma/charte/COQUE.md § 2 quater ; décision du propriétaire du 16 décembre 2026) : après le
// tronc commun, une icône par section. Cursus n'utilise pas RailSections / RailSection de la charte (norma/charte/ds/RailNav.tsx,
// écrits pour Next.js et liés à l'état d'AppShell) : ce module écrit le même HTML avec les mêmes classes (coque.css § 2 quater)
// et reprend leur comportement sur l'état de la barre de Cursus (layout/barre.ts) :
// - barre déployée (et tiroir ≤ 1024 px) : accordéon, une seule section ouverte à la fois, par défaut celle de la page
//   affichée ; un changement de page rouvre la section de la nouvelle page ;
// - rail (> 1024 px) : l'icône seule (libellé lu par les aides techniques, infobulle) ; un clic ouvre le volet
//   (`.coque-flyout`) à côté du rail ; en « toujours réduite », un arrêt court de la souris sur l'icône l'ouvre aussi ; le
//   volet se ferme quand la souris le quitte, par Échap (focus rendu à l'icône), par un clic ailleurs, quand on suit un
//   lien ou quand la barre se déploie. Ouvert au clavier, le focus va à sa première page ; Tab au-delà de la dernière le
//   referme.
// Le même volet sert au menu de la personne (pied de la barre) : `Volet`.
import {
  createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type FocusEvent, type MouseEvent, type ReactNode, type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { CaretRightIcon, type Icon } from '@phosphor-icons/react';
import { NAV_DELAYS } from '../../../norma/charte/ds/nav-mode.ts';
import { t } from '../i18n/langue.ts';
import { ID_MENU } from './Tiroir.tsx';

/** Disposition en tiroir (≤ 1024 px, COQUE.md § 8) : les sections y sont un accordéon, jamais un volet. */
export const MEDIA_TIROIR = '(max-width: 1024px)';
const abonner = (changer: () => void) => {
  const m = window.matchMedia(MEDIA_TIROIR);
  m.addEventListener('change', changer);
  return () => m.removeEventListener('change', changer);
};
export function useEcranTiroir(): boolean {
  return useSyncExternalStore(abonner, () => window.matchMedia(MEDIA_TIROIR).matches, () => false);
}

interface EtatRail {
  /** Section ouverte dans la barre déployée ; undefined : celle de la page affichée. */
  ouverte: string | null | undefined;
  ouvrir: (cle: string | null) => void;
  /** Section dont le volet est montré à côté du rail. */
  volet: string | null;
  setVolet: (cle: string | null) => void;
  /** La barre est réduite en rail (au-delà de 1024 px). */
  rail: boolean;
  /** Réglage « toujours réduite » : un arrêt de la souris sur l'icône ouvre le volet. */
  toujoursReduite: boolean;
}
const RailCtx = createContext<EtatRail>({ ouverte: undefined, ouvrir: () => {}, volet: null, setVolet: () => {}, rail: false, toujoursReduite: false });

/** Les sections de la barre, après le tronc commun : une `SectionRail` chacune (5 au plus). `page` : la page affichée. */
export function SectionsRail({ page, rail, toujoursReduite, children }: { page: string; rail: boolean; toujoursReduite: boolean; children: ReactNode }) {
  const [etat, setEtat] = useState<{ page: string; ouverte: string | null | undefined }>({ page, ouverte: undefined });
  const [volet, setVolet] = useState<string | null>(null);
  // Une nouvelle page rouvre sa propre section (le dernier choix de la personne ne vaut que sur la page où il a été fait).
  const ouverte = etat.page === page ? etat.ouverte : undefined;
  return (
    <RailCtx.Provider value={{ ouverte, ouvrir: cle => setEtat({ page, ouverte: cle }), volet, setVolet, rail, toujoursReduite }}>
      <nav className="coque-nav coque-rail-secs" aria-label={t('Menu sections')}>{children}</nav>
    </RailCtx.Provider>
  );
}

/**
 * Une section : une ligne comme une entrée (icône, libellé, pastille, caret). Barre déployée : ses pages en dessous quand
 * elle est ouverte ; rail : l'icône seule, ses pages dans le volet.
 */
export function SectionRail({ label, icon: I, actif, pastille, children }: { label: string; icon: Icon; actif: boolean; pastille?: ReactNode; children: ReactNode }) {
  const ctx = useContext(RailCtx);
  const cle = label;
  const deplie = ctx.ouverte === undefined ? actif : ctx.ouverte === cle;
  const enVolet = ctx.rail && ctx.volet === cle;
  const id = useId();
  const tete = useRef<HTMLButtonElement>(null);
  const minuteurOuvrir = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const minuteurFermer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const auClavier = useRef(false);
  const arreter = () => { clearTimeout(minuteurOuvrir.current); clearTimeout(minuteurFermer.current); };
  useEffect(() => arreter, []);
  // La barre s'est déployée (survol, clavier) ou la disposition a changé : pas de volet laissé derrière.
  useEffect(() => { if (!ctx.rail && ctx.volet === cle) ctx.setVolet(null); }, [ctx, cle]);

  const montrer = (clavier = false) => { arreter(); auClavier.current = clavier; ctx.setVolet(cle); };
  const cacher = (focusTete = false) => {
    arreter();
    if (ctx.volet === cle) ctx.setVolet(null);
    if (focusTete) tete.current?.focus();
  };
  const cacherBientot = () => {
    arreter();
    minuteurFermer.current = setTimeout(() => ctx.setVolet(null), 220);
  };

  return (
    <div className={`coque-rail-sec${deplie && !ctx.rail ? ' is-expanded' : ''}`}>
      <button ref={tete} type="button" className={`coque-entry coque-rail-head${actif ? ' is-on' : ''}`}
        aria-expanded={ctx.rail ? enVolet : deplie} aria-controls={ctx.rail ? (enVolet ? id : undefined) : id} title={ctx.rail ? label : undefined}
        onClick={e => {
          if (ctx.rail) { if (enVolet) cacher(); else montrer(e.detail === 0); return; }
          ctx.ouvrir(deplie ? null : cle);
        }}
        onPointerEnter={() => {
          if (!ctx.rail) return;
          clearTimeout(minuteurFermer.current);
          // « Toujours réduite » : un arrêt court sur l'icône ouvre le volet ; en « automatique », l'arrêt déploie la barre.
          if (ctx.toujoursReduite && !enVolet) minuteurOuvrir.current = setTimeout(() => ctx.setVolet(cle), NAV_DELAYS.short);
        }}
        onPointerLeave={() => { if (ctx.rail) { if (enVolet) cacherBientot(); else clearTimeout(minuteurOuvrir.current); } }}>
        <I size={16} className="coque-entry-icon" aria-hidden="true" />
        <span className="coque-entry-label">{label}</span>
        {pastille}
        <CaretRightIcon size={11} className="coque-rail-caret" aria-hidden="true" />
      </button>
      {!ctx.rail && deplie && <div className="coque-rail-items" id={id}>{children}</div>}
      {enVolet && (
        <Volet id={id} label={label} ancre={tete} clavier={auClavier.current} onEnter={() => clearTimeout(minuteurFermer.current)}
          onLeave={cacherBientot} fermer={cacher}>
          <div className="coque-nav">{children}</div>
        </Volet>
      )}
    </div>
  );
}

/**
 * Volet de verre posé dans <body> à côté de la barre (le flou du panneau couperait un élément fixe), à hauteur de son
 * ancre : pages d'une section en rail, menu de la personne. Fermé par Échap, un clic ailleurs, un lien suivi ou un bouton
 * choisi, Tab au-delà de son contenu ; `onLeave` : la souris le quitte (section), absent pour un menu.
 */
export function Volet({ id, label, ancre, clavier, onEnter, onLeave, fermer, children }: {
  id: string; label: string; ancre: RefObject<HTMLElement | null>; clavier: boolean;
  onEnter?: () => void; onLeave?: () => void; fermer: (focusAncre?: boolean) => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const placer = () => {
      const a = ancre.current?.getBoundingClientRect();
      const barre = document.getElementById(ID_MENU)?.getBoundingClientRect();
      const h = ref.current?.offsetHeight ?? 0;
      if (!a) return;
      const marge = 8;
      setPos({ top: Math.max(marge, Math.min(a.top - 10, window.innerHeight - h - marge)), left: (barre?.right ?? a.right) + marge });
    };
    placer();
    // La barre se déploie ou se replie (largeur animée) : le volet la suit.
    const barre = document.getElementById(ID_MENU);
    const obs = typeof ResizeObserver === 'function' && barre ? new ResizeObserver(placer) : null;
    if (obs && barre) obs.observe(barre);
    window.addEventListener('resize', placer);
    return () => { obs?.disconnect(); window.removeEventListener('resize', placer); };
  }, [ancre]);

  useEffect(() => {
    if (clavier) ref.current?.querySelector<HTMLElement>('a, button, input, select')?.focus();
    const appui = (e: PointerEvent) => {
      const c = e.target as Node;
      if (!ref.current?.contains(c) && !ancre.current?.contains(c)) fermer();
    };
    // Échap le ferme où que soit le focus (ouvert à la souris, le focus reste sur l'icône ou dans la page).
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      fermer(!!ref.current?.contains(document.activeElement) || document.activeElement === ancre.current);
    };
    document.addEventListener('pointerdown', appui);
    document.addEventListener('keydown', touche);
    return () => { document.removeEventListener('pointerdown', appui); document.removeEventListener('keydown', touche); };
  }, [clavier, ancre, fermer]);

  // Tab au-delà de la dernière page (ou Maj+Tab avant la première) : retour à l'ancre.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    const suivant = e.relatedTarget as Node | null;
    if (suivant && (ref.current?.contains(suivant) || ancre.current?.contains(suivant))) return;
    fermer(!suivant || suivant === document.body);
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('a[href], button')) fermer();
  };
  return createPortal(
    <div ref={ref} id={id} className="coque-flyout" role="group" aria-label={label} style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden' }}
      onPointerEnter={onEnter} onPointerLeave={onLeave} onBlur={onBlur} onClick={onClick}>
      <div className="coque-flyout-title">{label}</div>
      {children}
    </div>,
    document.body,
  );
}
