// Coque de l'application (Norma 2.3, logo de l'outil ; norma/charte/COQUE.md ; classes de norma/charte/coque.css) : barre latérale de
// 232 px (marque, recherche de pages ⌘K, sections du menu repliables en capitales, pied : espace et personne connectée),
// contenu où chaque page porte son en-tête (layout/Coque.tsx : fil d'Ariane, titre, recherche, actions, paire langue /
// affichage en dernier), notification, et reconnexion par-dessus l'écran quand la session expire (le reste devient inerte).
// Pas de barre d'en-tête globale sur grand écran. À 1024 px et moins, la barre latérale devient un tiroir ouvert par le
// bouton « Menu » de la barre supérieure (layout/Tiroir.tsx), qui porte aussi la paire langue / affichage. Lien
// « Aller au contenu » en tête, titre de l'onglet par page et focus sur le titre après un changement de page
// (layout/navigation.ts). Chaque pastille du menu est lue « N à traiter » par un lecteur d'écran.
// Les notifications passent par deux régions live toujours présentes (un lecteur d'écran n'annonce pas une
// région insérée avec son texte) : les succès en « status », les erreurs en « alert ».
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CaretUpDownIcon, CheckIcon, DeviceMobileIcon, KeyIcon, LifebuoyIcon, LockSimpleIcon, MagnifyingGlassIcon, PlusIcon, PushPinIcon, SignOutIcon, WarningIcon, XIcon, type Icon,
} from '@phosphor-icons/react';
import { droitsRh, PROFILS_RH, vuesDe } from '../../../shared/constants.ts';
import type { Role } from '../../../shared/types.ts';
import { Avatar } from '../components/ui.tsx';
import { allowedView, useStore, type Toast as StoreToast, type View } from '../state/store.tsx';
import { ID_CONTENU, useNavigationAnnoncee } from './navigation.ts';
import { Reconnexion } from './Reconnexion.tsx';
import { RechercheGlobale } from './RechercheGlobale.tsx';
import { BoutonMenu, ID_MENU, PiegeTiroir, useTiroir, type Tiroir } from './Tiroir.tsx';
// lot 11 — pwa : bandeaux hors ligne et mise à jour, installation, barre d'onglets de l'application installée.
import { BandeauHorsLigne } from '../components/BandeauHorsLigne.tsx';
import { BarreOnglets } from './BarreOnglets.tsx';
// Norma 2.0 (COQUE.md) : en-tête de page commun, paire langue / affichage, recherche de pages ⌘K (règle de la charte).
import { CoqueContexte, Preferences, type Coque } from './Coque.tsx';
import { matchPages } from '../../../norma/charte/ds/coque-rules.ts';
import { ToolLogo } from '../../../norma/charte/ds/ToolLogo.tsx';
// Norma 3.3 (COQUE.md § 2 ter) : barre de verre, rail d'icônes déployé au survol, épingle et son menu de réglage.
import { Popover } from '../../../norma/charte/ds/Popover.tsx';
import { MenuHeader, MenuItem } from '../../../norma/charte/ds/Menu.tsx';
import { NAV_DELAYS, NAV_MODES, type NavDelayName } from '../../../norma/charte/ds/nav-mode.ts';
import { NAV_DELAY_LABELS, NAV_MODE_LABELS } from './barre-libelles.ts';
import { useBarre, type Barre } from './barre.ts';
// Norma § 2 et § 7 (CU-N01) : chaînes sources anglaises traduites.
import { t, useLangue } from '../i18n/langue.ts';
import { ongletsDe } from './onglets.ts';
// Norma 2.4 — tronc commun des menus (layout/tronc.ts) ; Norma 3.4 — barre à un niveau (layout/menu.ts, layout/rail.tsx).
import { menuBarre, type MenuBarre, type NavGroup } from './menu.ts';
import { SectionRail, SectionsRail, useEcranTiroir, Volet } from './rail.tsx';
import { comptesTaches, useTaches } from '../state/taches.ts';
import { installer, useEtatPwa } from '../pwa/enregistrement.ts';

const VUES: [Role, string][] = [['rh', 'HR'], ['manager', 'Manager'], ['collaborateur', 'User']];

/** Groupe et libellé de la page affichée, traduits : fil d'Ariane de l'en-tête et titre de l'onglet. */
function pageAffichee(groups: NavGroup[], view: View, connecte: boolean): [string, string] {
  if (view === 'confidentialite') return ['Cursus', t('Privacy')];
  if (view === 'aide') return ['Cursus', t('Help')];
  // Hors du menu : ouverte depuis Paramètres.
  if (view === 'miseEnService') return [t('Administration'), t('Commissioning')];
  const g = groups.find(([, items]) => items.some(i => i.view === view));
  const page = g?.[1].find(i => i.view === view);
  // Tronc commun (groupe sans nom, layout/tronc.ts) : page sans section.
  if (g && page && !g[0]) return ['Cursus', t(page.label)];
  return g && page ? [t(g[0]), t(page.label)] : ['Cursus', connecte ? 'Cursus' : t('Sign-in')];
}

/** Fil d'Ariane de l'en-tête de page : section › page du menu (le nom de l'outil est dans la marque). */
function filAriane(groups: NavGroup[], view: View, connecte: boolean): string[] {
  const [groupe, page] = pageAffichee(groups, view, connecte);
  return groupe === 'Cursus' ? [] : [groupe, page];
}

/** Pastille d'une entrée du menu : le nombre, lu « N à traiter » par un lecteur d'écran. */
const Pastille = ({ n }: { n: number }) => (
  <span className="coque-badge"><span aria-hidden="true">{n}</span><span className="sr-only">, {t(`${n} to handle`)}</span></span>
);

/** Entrée du menu (`.coque-entry`), page courante `aria-current="page"` ; le choix referme le tiroir. */
function Entree({ view, label, icon: I, badge, actif, item, rail, choisir }: { view: View; label: string; icon: Icon; badge?: number; actif: boolean; item?: boolean; rail?: boolean; choisir: (v: View) => void }) {
  return (
    // Rail réduit (Norma 3.3) : le libellé n'est lu que par les aides techniques, l'infobulle le montre au pointeur.
    <a href={`/${view}`} className={`coque-entry${item ? ' is-item' : ''}`} aria-current={actif ? 'page' : undefined} title={rail ? label : undefined}
      onClick={e => { e.preventDefault(); choisir(view); }}>
      <I size={16} className="coque-entry-icon" aria-hidden="true" />
      <span className="coque-entry-label">{label}</span>
      {!!badge && <Pastille n={badge} />}
    </a>
  );
}

/**
 * Recherche de pages ⌘K (COQUE.md § 2), juste sous la marque : ⌘K / Ctrl+K y met le focus (hors dialogue), Entrée ouvre
 * la première page trouvée, Échap vide ; pendant la saisie, les pages trouvées (page et section) remplacent le menu.
 */
function RecherchePages({ pages, choisir, children }: { pages: { view: View; label: string; section: string; icon: Icon; badge?: number }[]; choisir: (v: View) => void; children: ReactNode }) {
  const [q, setQ] = useState('');
  const champ = useRef<HTMLInputElement>(null);
  const trouvees = useMemo(() => matchPages(pages, q), [pages, q]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 'k' || document.querySelector('[aria-modal="true"]:not(aside)')) return;
      e.preventDefault();
      champ.current?.focus();
      champ.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const aller = (v: View) => { setQ(''); choisir(v); };
  return (
    <>
      <div className="coque-pagesearch">
        <MagnifyingGlassIcon size={13} className="coque-pagesearch-icon" aria-hidden="true" />
        <input ref={champ} className="input" type="search" value={q} placeholder={t('Go to a page…')} aria-label={t('Go to a page…')}
          aria-keyshortcuts="Control+K Meta+K" autoComplete="off" spellCheck={false} onChange={e => setQ(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape' && q) { e.preventDefault(); e.stopPropagation(); setQ(''); }
            else if (e.key === 'Enter' && trouvees.length) { e.preventDefault(); aller(trouvees[0].view); }
          }} />
        <span className="coque-kbd" aria-hidden="true">⌘K</span>
      </div>
      {q.trim() ? (
        <nav className="coque-nav" aria-label={t('Main menu')}>
          {trouvees.map(p => (
            <a key={p.view} href={`/${p.view}`} className="coque-entry" onClick={e => { e.preventDefault(); aller(p.view); }}>
              <p.icon size={16} className="coque-entry-icon" aria-hidden="true" />
              <span className="coque-entry-hit">
                <span className="coque-entry-label">{p.label}</span>
                <span className="coque-entry-section">{p.section}</span>
              </span>
              {!!p.badge && <Pastille n={p.badge} />}
            </a>
          ))}
          {!trouvees.length && <span className="coque-nav-empty">{t('No page matches')}</span>}
        </nav>
      ) : children}
    </>
  );
}

/** Une action du menu de la personne. */
interface ActionPersonne { label: string; icon: Icon; faire: () => void; actif?: boolean }

/**
 * La personne, seule au pied de la barre (Norma 3.4, COQUE.md § 2 quater, Q5) : avatar, nom et rôle ; un clic ouvre son
 * menu dans un volet à côté de la barre (layout/rail.tsx : Échap, clic ailleurs, choix d'une action le ferment) ; dans le
 * tiroir (≤ 1024 px, `enLigne`), au-dessus de la personne, dans la barre même.
 */
function MenuPersonne({ nom, role, rail, enLigne, actions }: { nom: string | null; role: string; rail: boolean; enLigne: boolean; actions: ActionPersonne[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [clavier, setClavier] = useState(false);
  const ancre = useRef<HTMLButtonElement>(null);
  const id = useId();
  const fermer = useCallback((focus?: boolean) => { setOuvert(false); if (focus) ancre.current?.focus(); }, []);
  const liste = (
    <div className="coque-nav" role="menu" aria-label={nom ?? t('Account')} id={enLigne ? id : undefined}>
      {actions.map(a => (
        <button key={a.label} type="button" role="menuitem" className="coque-entry" aria-current={a.actif ? 'page' : undefined}
          onClick={() => { if (enLigne) setOuvert(false); a.faire(); }}>
          <a.icon size={16} className="coque-entry-icon" aria-hidden="true" />
          <span className="coque-entry-label">{a.label}</span>
        </button>
      ))}
    </div>
  );
  return (
    <>
      {ouvert && enLigne && liste}
      <button ref={ancre} type="button" className="coque-user" aria-haspopup="true" aria-expanded={ouvert} aria-controls={ouvert ? id : undefined}
        title={rail ? (nom ?? role) : undefined} onClick={e => { setClavier(e.detail === 0); setOuvert(o => !o); }}>
        {nom ? <Avatar nom={nom} size={28} /> : <span className="coque-avatar" aria-hidden="true">—</span>}
        <span className="coque-who">
          <span className="coque-who-name">{nom ?? t('Not signed in')}</span>
          <span className="coque-who-role">{role}</span>
        </span>
        <CaretUpDownIcon size={13} className="coque-user-caret" aria-hidden="true" />
      </button>
      {ouvert && !enLigne && (
        <Volet id={id} label={nom ?? t('Account')} ancre={ancre} clavier={clavier} fermer={fermer}>{liste}</Volet>
      )}
    </>
  );
}

function Sidebar({ menu, tiroir, barre: verre }: { menu: MenuBarre; tiroir: Tiroir; barre: Barre }) {
  const { session, data, view, go, switchMode, bascule, logout, openDialog, reconnexion, horsLigne } = useStore();
  // lot 11 — pwa : saisies encore gardées sur l'appareil, tous espaces confondus (la déconnexion purge toute la file) :
  // confirmation d'abord.
  const deconnecter = () => void horsLigne.taille().then(n => n ? openDialog({ type: 'deconnexion', n }) : logout());
  const barre = useRef<HTMLElement>(null);
  // Écran étroit : un choix (page, espace, mot de passe, déconnexion) referme d'abord le tiroir.
  const puis = (f: () => void) => () => { tiroir.fermer(); f(); };
  const choisir = (v: View) => { tiroir.fermer(); go(v); };
  const role = session?.role ?? 'rh';
  const user = session?.user ?? null;
  const compte = session?.compte ?? null;
  const roleLabel = user ? user.intitule : t(role === 'manager' ? 'Manager space' : role === 'collaborateur' ? 'Employee space' : 'HR space');
  // Démonstration : les trois vues, connexion libre. Sinon : les espaces du compte, s'il en a plusieurs ; l'espace RH d'un
  // profil restreint porte le nom court du profil (HSE, Paie, Lecture).
  const vues = session?.demo ? VUES : user && compte && compte.espaces.length > 1
    ? VUES.filter(([r]) => compte.espaces.includes(r)).map(([r, l]): [Role, string] => [r, r === 'rh' ? PROFILS_RH[compte.profilRh]?.espace ?? t(l) : t(l)])
    : [];
  const vuesAffichees = session?.demo ? vues.map(([r, l]): [Role, string] => [r, t(l)]) : vues;
  const { installable, standalone } = useEtatPwa();
  const installableIci = installable && !standalone && typeof window !== 'undefined' && window.isSecureContext;
  const ouvert = tiroir.ouvert;
  // Rail réduit (au-delà de 1024 px seulement : coque.css) ; jamais dans le tiroir ouvert.
  const tiroirEcran = useEcranTiroir();
  const rail = verre.etroite && !ouvert && !tiroirEcran;
  const { pref } = verre;
  // Pages de la recherche ⌘K : celles du menu de l'espace, celles sorties de la barre (Pointages, onglet de Mes temps),
  // puis Confidentialité et Aide (menu de la personne) : aucune page n'est perdue.
  const pages = useMemo(() => [
    ...[...menu.groups, ...menu.horsBarre].flatMap(([g, items]) => items.map(i => ({ view: i.view, label: t(i.label), section: g ? t(g) : 'Cursus', icon: i.icon, badge: i.badge }))),
    ...(data ? [{ view: 'confidentialite' as View, label: t('Privacy'), section: 'Cursus', icon: LockSimpleIcon }, { view: 'aide' as View, label: t('Help'), section: 'Cursus', icon: LifebuoyIcon }] : []),
  ], [menu, data]);
  return (
    <>
      {/* Tiroir ouvert : fond qui le referme ; la page derrière devient inerte. */}
      <div className={`coque-backdrop${ouvert ? ' is-on' : ''}`} aria-hidden="true" onClick={tiroir.fermer} />
      <aside ref={barre} id={ID_MENU} className={`coque-side${ouvert ? ' is-open' : ''}${rail ? ' is-narrow' : ''}`} tabIndex={ouvert ? -1 : undefined}
        role={ouvert ? 'dialog' : undefined} aria-modal={ouvert || undefined} aria-label={t('Main menu')} {...verre.evenements}>
        {ouvert && <PiegeTiroir barre={barre} actif={!reconnexion} fermer={tiroir.fermer} />}
        <div className="coque-brand">
          <span className="coque-logo coque-logo-mark"><ToolLogo code="cursus" /></span>
          <span className="coque-wordmark">Cursus</span>
          {/* Épingle (Norma 3.3, au-delà de 1024 px) : comportement du menu et délai avant déploiement, cookie atrium-nav. */}
          <Popover
            trigger={<PushPinIcon size={15} weight={pref.mode === 'open' ? 'fill' : 'regular'} aria-hidden="true" />}
            triggerClassName="btn btn-ghost btn-icon coque-pin"
            triggerLabel={t('Menu behaviour')}
            anchorClassName="coque-pin-anchor"
            open={verre.menuOuvert}
            onOpenChange={verre.setMenuOuvert}
            align="end"
            zIndex={45}
            width="min(216px, 80vw)"
          >
            <MenuHeader>{t('Menu behaviour')}</MenuHeader>
            {NAV_MODES.map(m => (
              <MenuItem key={m} selected={pref.mode === m} onClick={() => verre.choisir({ mode: m, delay: pref.delay })}>{t(NAV_MODE_LABELS[m])}</MenuItem>
            ))}
            <MenuHeader>{t('Delay before expanding')}</MenuHeader>
            {(Object.keys(NAV_DELAYS) as NavDelayName[]).map(d => (
              <MenuItem key={d} selected={pref.delay === NAV_DELAYS[d]} disabled={pref.mode !== 'auto'}
                onClick={() => verre.choisir({ mode: pref.mode, delay: NAV_DELAYS[d] })}>{t(NAV_DELAY_LABELS[d])}</MenuItem>
            ))}
          </Popover>
          <button type="button" className="btn btn-ghost btn-icon coque-side-close" aria-label={t('Close menu')} title={t('Close menu')} onClick={tiroir.fermer}>
            <XIcon size={18} aria-hidden="true" />
          </button>
        </div>
        {data && (
          <RecherchePages pages={pages} choisir={choisir}>
            {/* Tronc commun des menus (Norma 2.4, COQUE.md § 2 bis), juste sous la recherche de pages. */}
            <nav className="coque-nav coque-base-nav" aria-label={t('Common menu')}>
              {menu.tronc.map(it => (
                <Entree key={it.view} {...it} label={t(it.label)} actif={view === it.view} rail={rail} choisir={choisir} />
              ))}
            </nav>
            {/* Barre à un niveau (Norma 3.4, COQUE.md § 2 quater) : une icône par section ; une section d'une seule page est
                une entrée. */}
            {menu.sections.length > 0 && (
              <SectionsRail page={view} rail={rail} toujoursReduite={pref.mode === 'rail'}>
                {menu.sections.map(({ label, icon, items }) => {
                  if (items.length === 1) {
                    const it = items[0];
                    return <Entree key={label} {...it} label={t(it.label)} actif={view === it.view} rail={rail} choisir={choisir} />;
                  }
                  const aTraiter = items.reduce((n, i) => n + (i.badge ?? 0), 0);
                  return (
                    <SectionRail key={label} label={t(label)} icon={icon} actif={items.some(i => i.view === view)} pastille={aTraiter > 0 ? <Pastille n={aTraiter} /> : undefined}>
                      {items.map(it => <Entree key={it.view} {...it} label={t(it.label)} item actif={view === it.view} choisir={choisir} />)}
                    </SectionRail>
                  );
                })}
              </SectionsRail>
            )}
          </RecherchePages>
        )}
        {/* Pied : l'espace (RH, manager, collaborateur ; « Vue » en démonstration), puis la personne connectée. */}
        <div className="coque-side-foot">
          {vuesAffichees.length > 0 && (
            <div className="side-block">
              <span className="side-label">{t(session?.demo ? 'View' : 'Workspace')}</span>
              {/* Pendant le changement, l'espace actuel reste affiché jusqu'à l'arrivée des données du nouveau. */}
              <div className="seg seg-espace" role="radiogroup" aria-label={t('Workspace')} aria-busy={bascule}>
                {vuesAffichees.map(([r, l]) => (
                  <label key={r} className="seg-opt">
                    <input type="radio" name="mode" checked={role === r} disabled={bascule} onChange={puis(() => switchMode(r))} />{l}
                  </label>
                ))}
              </div>
            </div>
          )}
          {/* Pied = la personne seule (Norma 3.4) : son menu porte le mot de passe, Confidentialité, Aide, « Installer
              l'application » et la déconnexion. */}
          <MenuPersonne nom={user?.nom ?? null} role={roleLabel} rail={rail} enLigne={ouvert || tiroirEcran} actions={[
            ...(user && session?.methode === 'local' ? [{ label: t('Change my password'), icon: KeyIcon, faire: puis(() => openDialog({ type: 'motDePasse' })) }] : []),
            { label: t('Privacy'), icon: LockSimpleIcon, faire: () => choisir('confidentialite'), actif: view === 'confidentialite' },
            { label: t('Help'), icon: LifebuoyIcon, faire: () => choisir('aide'), actif: view === 'aide' },
            // lot 11 — pwa : proposé par le navigateur (Android, Chrome, Edge), jamais une fois installée.
            ...(installableIci ? [{ label: t('Install the application'), icon: DeviceMobileIcon, faire: puis(() => void installer()) }] : []),
            ...(user ? [{ label: t('Sign out'), icon: SignOutIcon, faire: puis(deconnecter) }] : []),
          ]} />
        </div>
      </aside>
    </>
  );
}

/**
 * Barre supérieure (≤ 1024 px, COQUE.md § 8), premier élément de <main> : bouton « Menu » (sa pastille totalise celles
 * du menu) · marque · paire langue / affichage, dernier élément. Masquée sur grand écran (coque.css).
 */
function BarreSuperieure({ groups, tiroir }: { groups: NavGroup[]; tiroir: Tiroir }) {
  const aTraiter = groups.reduce((n, [, items]) => n + items.reduce((m, i) => m + (i.badge ?? 0), 0), 0);
  return (
    <div className="coque-topbar" data-print-hide="">
      <BoutonMenu tiroir={tiroir} aTraiter={aTraiter} />
      <span className="coque-topbar-brand"><span className="coque-topbar-mark"><ToolLogo code="cursus" size={20} /></span>Cursus</span>
      <div className="coque-topbar-tools"><Preferences /></div>
    </div>
  );
}

/** Ce que la coque donne à l'en-tête de chaque page : fil d'Ariane, recherche des collaborateurs, « Nouvelle session ». */
function useCoque(groups: NavGroup[]): Coque {
  const { session, view, ui, openDialog, data } = useStore();
  const fil = filAriane(groups, view, !!session?.user);
  // Recherche si l'espace ouvre l'annuaire (service RH, profils de l'espace RH qui l'ont, manager sur son équipe) ;
  // nouvelle session pour le service RH et le référent HSE.
  const user = data?.user;
  const recherche = !!user && user.role !== 'collaborateur' && vuesDe(user.role, user.profilRh).includes('collaborateurs');
  const sessions = !!user && droitsRh(user).includes('formations');
  const connecte = !!session?.user && !!data;
  return {
    fil,
    // Suggestions au fil de la frappe ; la fiche s'ouvre sur Entrée ou au clic (t152, layout/RechercheGlobale.tsx).
    recherche: connecte && recherche ? <RechercheGlobale data={data} role={user.role} /> : undefined,
    nouvelleSession: connecte && sessions ? (principale: boolean) => (
      <button type="button" className={`btn btn-${principale ? 'primary' : 'secondary'}`} onClick={() => openDialog({ type: 'session', f: ui.formationFilter ?? undefined })}>
        <PlusIcon size={14} aria-hidden="true" /><span>{t('New session')}</span>
      </button>
    ) : undefined,
  };
}

/** Notification : coche pour un succès (effacé seul), avertissement pour une erreur (reste affichée). */
function Carte({ toast, fermer }: { toast: StoreToast; fermer: () => void }) {
  return (
    <div className={`toast${toast.error ? ' error' : ''}`}>
      {toast.error ? <WarningIcon size={16} weight="bold" aria-hidden="true" /> : <CheckIcon size={14} weight="bold" aria-hidden="true" />}
      <span>{toast.error && <span className="sr-only">{t('Error: ')}</span>}{toast.text}</span>
      <button type="button" className="btn btn-ghost btn-icon toast-fermer" aria-label={t('Close the notification')} title={t('Close')} onClick={fermer}>
        <XIcon size={12} />
      </button>
    </div>
  );
}

export function Toast() {
  const { toast, fermerNotification } = useStore();
  return (
    <div className="toasts">
      <div role="status" aria-live="polite" aria-atomic="true">
        {toast && !toast.error && <Carte key={toast.id} toast={toast} fermer={fermerNotification} />}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true">
        {toast?.error && <Carte key={toast.id} toast={toast} fermer={fermerNotification} />}
      </div>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { session, data, reconnexion, loading, view } = useStore();
  // Langue affichée : la coque et les pages sont rendues de nouveau quand elle change (sélecteur FR / EN).
  useLangue();
  const role = session?.role ?? 'rh';
  // Tronc commun des menus (Norma 2.4, layout/tronc.ts) : groupe sans nom en tête, les vues reprises quittent leur section ;
  // pastilles des tâches et approbations de toute la suite (state/taches.ts).
  const taches = useTaches(session?.user ? data : null);
  const menu = useMemo((): MenuBarre => {
    if (!data) return { tronc: [], sections: [], groups: [], horsBarre: [] };
    const accueil = allowedView(role, '', role === 'rh' ? data.settings.vueInitiale : undefined, data.user.profilRh);
    return menuBarre(data, role, { accueil, vues: vuesDe(role, data.user.profilRh), comptesTaches: comptesTaches(taches) });
  }, [data, role, taches]);
  const groups = menu.groups;
  // Fil d'Ariane et titre de l'onglet : aussi les pages sorties de la barre (Pointages › Temps & absences).
  const pagesConnues = useMemo(() => [...menu.groups, ...menu.horsBarre], [menu]);
  const tiroir = useTiroir();
  const barre = useBarre();
  const coque = useCoque(pagesConnues);
  // Page affichée (null pendant le chargement) : titre de l'onglet, focus sur son titre quand elle change.
  const connecte = !!session?.user;
  const enCours = loading || (connecte && !data);
  useNavigationAnnoncee(enCours ? null : connecte ? `${role}/${view}` : view === 'confidentialite' || view === 'aide' ? view : 'connexion',
    enCours ? null : pageAffichee(pagesConnues, view, connecte)[1]);
  const allerAuContenu = (e: React.MouseEvent) => { e.preventDefault(); document.getElementById(ID_CONTENU)?.focus(); };
  return (
    <>
      <a className="coque-skip" href={`#${ID_CONTENU}`} onClick={allerAuContenu}>{t('Skip to main content')}</a>
      {/* Coque commune (Norma 2.0, COQUE.md) : barre latérale | contenu ; ≤ 1024 px, tiroir et barre supérieure. Norma 3.3 :
          barre de verre, colonne du rail réservée (`is-rail`) sauf en mode « toujours déployé ». */}
      <div className={`coque app${barre.rail ? ' is-rail' : ''}`} inert={!!reconnexion}>
        <Sidebar menu={menu} tiroir={tiroir} barre={barre} />
        <main className="coque-main content" id={ID_CONTENU} tabIndex={-1} inert={tiroir.ouvert}>
          <BarreSuperieure groups={groups} tiroir={tiroir} />
          <BandeauHorsLigne />
          <CoqueContexte.Provider value={coque}>{children}</CoqueContexte.Provider>
        </main>
        {connecte && data && <BarreOnglets onglets={ongletsDe(groups)} tiroir={tiroir} />}
      </div>
      {reconnexion && <Reconnexion />}
      <Toast />
    </>
  );
}
