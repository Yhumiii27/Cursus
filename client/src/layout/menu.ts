// Menu de la barre latérale de chaque espace (RH, manager, collaborateur), sans composant React (tests/client-menu.test.ts) :
// les groupes du menu (`navGroups`, avec les entrées des chantiers du lot 12) puis leur répartition dans la barre à un
// niveau de Norma 3.4 (norma/charte/COQUE.md § 2 quater, décision du propriétaire du 16 décembre 2026 ; `menuBarre`) :
// - tronc commun (layout/tronc.ts : Accueil, Mes tâches, Mes approbations, Mes temps, Mes absences), puis une icône par
//   section (5 au plus) ; une section d'une seule page devient une entrée ; une section vide n'existe pas ;
// - une page qui est l'accueil de l'espace quitte sa section (Tableau de bord du service RH, Équipe du manager : doublons
//   de l'Accueil), sa pastille passe à l'Accueil ;
// - Pointages devient un onglet de Mes temps (pages/Temps.tsx, pages/Pointages.tsx : `OngletsMesTemps`), sa pastille passe
//   à Mes temps ; la page reste dans la recherche ⌘K (`horsBarre`) ;
// - Confidentialité, Aide et « Installer l'application » sont dans le menu de la personne (layout/Shell.tsx).
// Au plus 12 lignes sur l'écran de référence 1366 × 768 (`railProblem` de la charte, contrôlé par le test).
import {
  AirplaneIcon, BellIcon, BookOpenIcon, /* lot 12 — C5 */ CalendarCheckIcon, BooksIcon, BriefcaseIcon, CalendarBlankIcon, ChartBarIcon, ChartLineIcon, ChatIcon,
  ClockIcon, GearSixIcon, GraduationCapIcon, HardHatIcon, HouseIcon, IdentificationCardIcon, ListIcon, MapPinIcon, ReceiptIcon, ShieldCheckIcon, TargetIcon,
  TreeStructureIcon, UserIcon, UsersThreeIcon, type Icon,
} from '@phosphor-icons/react';
import { droitsRh, vuesDe } from '../../../shared/constants.ts';
import { aFaireCollaborateur } from '../../../shared/rules/a-faire.ts';
import { obligations, perimetreEntretiens } from '../../../shared/rules/entretiens.ts';
import { organigrammeOuvertA } from '../../../shared/rules/organigramme.ts';
import { evaluationsAFaireManager } from '../../../shared/rules/evaluation-formation.ts';
import type { Dataset, PerimetreDelegation, Role } from '../../../shared/types.ts';
import { domaineDe } from '../state/derived.ts';
import type { View } from '../state/store.tsx';
import { decideur } from '../state/delegues.ts';
import { sansReprises, tronc, type EntreeTronc } from './tronc.ts';
// lot 12 — C5 (planning d'équipe)
import { planifieLuiMeme } from '../components/planning/planning-vue.ts';
// lot 12 — C3 (entretiens suivis et 360°)
import { ChatsCircleIcon } from '@phosphor-icons/react';
import { avisADonner } from '../../../shared/rules/a-faire.ts';
// lot 12 — C6 (badgeage virtuel)
import { TimerIcon } from '@phosphor-icons/react';
import { correctionsAValider, pointe } from '../components/temps/pointage-etat.ts';

/** Entrée du menu : `label` et le nom du groupe sont des chaînes sources anglaises, traduites là où elles s'affichent (t). */
export interface NavItem { view: View; label: string; icon: Icon; badge?: number }
export type NavGroup = [string, NavItem[]];

/**
 * lot 12 — entrées du menu des chantiers (socle) : une fonction par chantier, dans son bloc, qui rend ses entrées pour
 * l'espace affiché, chacune avec le groupe où elle se range (un groupe existant de l'espace, à sa fin, ou un nouveau
 * groupe, en fin de menu) et sa pastille. Les groupes de `navGroups` ne changent pas ; dans l'espace RH, les entrées sont
 * filtrées ensuite par les écrans du profil, comme les autres.
 */
type EntreesMenu = (data: Dataset, d: ReturnType<typeof domaineDe>, role: Role) => [string, NavItem][];
const ENTREES_LOT12: readonly EntreesMenu[] = [
  // lot 12 — C1 (forfait annuel en heures)
  // lot 12 — C2 (notes de frais : activation)
  // lot 12 — C3 (entretiens suivis et 360°) : « Mes objectifs » du collaborateur (réglage objectifsActifs), pastille : objectifs
  // proches de leur échéance sans mise à jour (shared/rules/a-faire.ts).
  (data, d, role) => (role === 'collaborateur' && data.settings.objectifsActifs
    ? [['My space', { view: 'objectifs', label: 'My objectives', icon: TargetIcon, badge: aFaireCollaborateur(d, data.user.empId).objectifs.length }]] : []),
  // Feedback 360° (étape 3) : « Avis demandés » le module activé, pour qui est ou a été sollicité comme répondant
  // (collaborateur ; manager sollicité comme N+2 ou collègue) ; pastille : avis encore à donner.
  (data, d, role) => {
    const me = data.user.empId;
    if (!data.settings.feedback360Actif || me == null || role === 'rh') return [];
    if (role === 'manager' && !(data.feedbackSollicitations ?? []).some(s => s.repondantEmpId === me)) return [];
    return [['My space', { view: 'avis', label: 'Feedback requested', icon: ChatsCircleIcon, badge: avisADonner(data.feedbackSollicitations ?? [], me, d.ti).length }]];
  },
  // lot 12 — C4 (organismes de formation et e-learning)
  // lot 12 — C5 (planning d'équipe) : « Mon planning » du collaborateur, le module activé ; pastille : échanges proposés à
  // lui, à accepter ou refuser. Le planning de l'équipe est un onglet de Temps de travail.
  // Le manager lui-même planifié (ses postes ou des échanges qui le concernent dans son instantané) l'a aussi.
  (data, _d, role) => (data.settings.planningActif && (role === 'collaborateur' || (role === 'manager' && data.user.empId != null && planifieLuiMeme(data, data.user.empId)))
    ? [['Time & absences', { view: 'planning', label: 'My schedule', icon: CalendarCheckIcon, badge: (data.echangesPoste ?? []).filter(e => e.statut === 'propose' && e.partenaireId === data.user.empId).length }]]
    : []),
  // lot 12 — C6 (badgeage virtuel) : entrée « Pointages » le module activé, pour qui pointe ou décide de corrections
  // (manager, service RH ; profils restreints : jamais, `vuesDe`) ; pastille : corrections à valider.
  (data, d, role) => {
    if (!data.settings.pointageActif) return [];
    const rh = droitsRh(data.user).includes('rh'), me = data.user.empId, soi = data.user.salarieId ?? null;
    if (role === 'collaborateur' && !pointe(data, me)) return [];
    const badge = correctionsAValider(d, { rh, manager: role === 'manager', me, soi }).length;
    return [['Time & absences', { view: 'pointages', label: role === 'collaborateur' ? 'My clock-ins' : 'Clock-ins', icon: TimerIcon, badge }]];
  },
];

/** Entrées du lot 12 pour cet espace (`ENTREES_LOT12`). */
const entreesLot12: EntreesMenu = (data, d, role) => ENTREES_LOT12.flatMap(f => f(data, d, role));

/** Groupes du menu avec les entrées du lot 12 (`entreesLot12`) rangées dans leur groupe. */
function avecLot12(groupes: NavGroup[], entrees: readonly [string, NavItem][]): NavGroup[] {
  if (!entrees.length) return groupes;
  const out = groupes.map(([g, items]): NavGroup => [g, [...items]]);
  for (const [g, item] of entrees) {
    const groupe = out.find(([nom]) => nom === g);
    if (groupe) groupe[1].push(item);
    else out.push([g, [item]]);
  }
  return out;
}

export function navGroups(data: Dataset | null, role: Role): NavGroup[] {
  if (!data) return [];
  const d = domaineDe(data);
  const me = data.user.empId;
  // Entretiens en retard de l'équipe : ceux du manager lui-même relèvent de son responsable (espace collaborateur).
  const late = obligations(d, perimetreEntretiens(data)).filter(o => o.kind === 'epp' && o.st === 'late').length;
  // Service RH (jamais pour ses propres demandes) ou manager direct ; les profils restreints ne valident rien.
  const rh = droitsRh(data.user).includes('rh'), soi = data.user.salarieId ?? null;
  // Délégation (t135) : aussi les demandes dont le manager connecté décide comme suppléant (state/delegues.ts).
  const canValidate = (empId: number, perimetre: PerimetreDelegation) => {
    const e = d.emp(empId);
    return !!e && ((rh && empId !== soi) || (role === 'manager' && decideur(d, e, me, perimetre)));
  };
  const nQ = data.feuilles.filter(f => f.statut === 'soumise' && canValidate(f.empId, 'feuilles')).length;
  // Demandes à valider ; pour le RH, aussi les absences signalées à qualifier.
  const nAbs = data.absences.filter(a => (a.statut === 'demandee' && canValidate(a.empId, 'absences')) || (rh && a.statut === 'signalee' && a.empId !== soi)).length;
  // lot 11 — notes de frais : entrée du menu le module activé ; pastille : notes à contrôler (service RH, comptabilité), à
  // valider (manager : équipe directe et délégations « frais »), à corriger (collaborateur).
  const fraisActifs = !!data.settings.notesFraisActives;
  const notesFrais = data.notesFrais ?? [];
  const frais = (label: string, badge: number): NavItem[] => (fraisActifs ? [{ view: 'frais', label, icon: ReceiptIcon, badge }] : []);
  if (role === 'rh') {
    const nReq = droitsRh(data.user).includes('formations') ? data.demandesCollab.filter(r => r.statut === 'attente').length : 0;
    // Écrans du profil (référent HSE, paie, lecture seule : une partie de l'espace RH).
    const vues = vuesDe('rh', data.user.profilRh);
    const groupes: NavGroup[] = [
      ['Steering', [{ view: 'dashboard', label: 'Dashboard', icon: HouseIcon, badge: nReq }, { view: 'echeances', label: 'Due dates', icon: BellIcon }, { view: 'budget', label: 'Training plan & budget', icon: ChartBarIcon },
        // lot 11 — indicateurs : BDESE et index d'égalité (service RH et lecture seule).
        { view: 'indicateurs', label: 'Social indicators', icon: ChartLineIcon }]],
      ['Employees', [{ view: 'collaborateurs', label: 'Directory', icon: UserIcon, badge: data.employes.filter(e => !e.equipe).length }, { view: 'equipes', label: 'Teams & managers', icon: UsersThreeIcon }, /* lot 11 — organigramme */ { view: 'organigramme', label: 'Organisation chart', icon: TreeStructureIcon }, { view: 'entretiens', label: 'Reviews', icon: ChatIcon, badge: late },
        /* lot 14 — personnes sur site */ { view: 'site', label: 'People on site', icon: IdentificationCardIcon }]],
      // Norma 3.4 (barre à un niveau) : Compétences et Prévention fusionnent. Compte professionnel de prévention (lot 7) :
      // service RH, référent HSE et lecture seule.
      ['Skills & prevention', [{ view: 'formations', label: 'Training', icon: BookOpenIcon }, { view: 'habilitations', label: 'Authorisations', icon: ShieldCheckIcon },
        { view: 'prevention', label: 'Exposures (C2P)', icon: HardHatIcon }]],
      ['Time & absences', [{ view: 'temps', label: 'Timesheets', icon: ClockIcon, badge: nQ }, { view: 'absences', label: 'Leave & absences', icon: CalendarBlankIcon, badge: nAbs }]],
      ['Projects & travel', [{ view: 'missions', label: 'Assignments', icon: MapPinIcon }, { view: 'voyages', label: 'Trips', icon: AirplaneIcon, badge: data.demandesKeystone.filter(x => x.statut === 'attente').length }, { view: 'chantiers', label: 'Worksites · Go / No Go', icon: BriefcaseIcon },
        // lot 11 — notes de frais : contrôle (service RH, comptabilité), jamais sa propre note.
        ...frais('Expense reports', notesFrais.filter(n => n.statut === 'validee' && n.empId !== soi).length)]],
      ['Administration', [{ view: 'referentiels', label: 'Reference data', icon: BooksIcon }, { view: 'parametres', label: 'Settings', icon: GearSixIcon }]],
    ];
    // Profil Paie : le groupe « Collaborateurs » ne garde que l'organigramme (lot 11).
    return avecLot12(groupes, entreesLot12(data, d, role)).map(([g, items]): NavGroup => [g, items.filter(i => vues.includes(i.view))]).filter(([, items]) => items.length > 0);
  }
  // lot 11 — organigramme : entrée du menu selon le réglage `organigrammeOuvert` (shared/rules/organigramme.ts).
  const organigramme: NavItem[] = organigrammeOuvertA(data.settings.organigrammeOuvert, role) ? [{ view: 'organigramme', label: 'Organisation chart', icon: TreeStructureIcon }] : [];
  if (role === 'manager') {
    return avecLot12([
      // Formations : évaluations à froid à faire sur l'équipe directe (lot 7, t121, shared/rules/evaluation-formation.ts).
      ['My team', [{ view: 'collaborateurs', label: 'Team', icon: UserIcon }, { view: 'formations', label: 'Training', icon: BookOpenIcon, badge: evaluationsAFaireManager(d, me).length }, { view: 'entretiens', label: 'Reviews', icon: ChatIcon, badge: late }]],
      ['Time & absences', [{ view: 'temps', label: 'Timesheets', icon: ClockIcon, badge: nQ }, { view: 'absences', label: 'Leave & absences', icon: CalendarBlankIcon, badge: nAbs }]],
      ['Projects & travel', [{ view: 'missions', label: 'Assignments', icon: MapPinIcon },
        // lot 11 — notes de frais
        ...frais('Expense reports', notesFrais.filter(n => n.statut === 'soumise' && !n.medicale && canValidate(n.empId, 'frais')).length)]],
      ...(organigramme.length ? [['Organisation', organigramme] as NavGroup] : []),
    ], entreesLot12(data, d, role));
  }
  // Collaborateur : comptes rendus à signer, feuilles renvoyées ou semaine passée à soumettre, évaluations de formation
  // attendues (accueil, lot 7 t121) : shared/rules/a-faire.ts.
  const aFaire = aFaireCollaborateur(d, me);
  return avecLot12([
    ['My space', [{ view: 'portail', label: 'Home', icon: HouseIcon, badge: aFaire.evaluations.length },
      // lot 11 — notes de frais : en deuxième, pour la barre d'onglets de l'application installée (saisie au téléphone).
      ...frais('My expenses', notesFrais.filter(n => n.empId === me && n.statut === 'a_corriger').length),
      { view: 'entretiens', label: 'My reviews', icon: ChatIcon, badge: aFaire.comptesRendus.length }]],
    ['Time & absences', [{ view: 'temps', label: 'My hours', icon: ClockIcon, badge: aFaire.feuilles.length }, { view: 'absences', label: 'My absences', icon: CalendarBlankIcon }]],
    ...(organigramme.length ? [['Organisation', organigramme] as NavGroup] : []),
  ], entreesLot12(data, d, role));
}


/** Icône de chaque section dans le rail (Norma 3.4 : l'icône est obligatoire, le rail ne montre qu'elle). */
const ICONES_SECTIONS: Record<string, Icon> = {
  'Steering': ChartBarIcon, 'Employees': UsersThreeIcon, 'Skills & prevention': GraduationCapIcon, 'Time & absences': ClockIcon,
  'Projects & travel': BriefcaseIcon, 'Administration': GearSixIcon, 'My team': UsersThreeIcon, 'Organisation': TreeStructureIcon, 'My space': UserIcon,
};

/** Une section de la barre : libellé (source anglaise), icône, pages (une seule : rendue comme une entrée). */
export interface SectionBarre { label: string; icon: Icon; items: NavItem[] }

export interface MenuBarre {
  /** Tronc commun (premier bloc). */
  tronc: EntreeTronc[];
  /** Sections après le tronc, dans l'ordre du menu (5 au plus). */
  sections: SectionBarre[];
  /** Le menu entier : tronc (groupe sans nom) puis sections ; fil d'Ariane, recherche ⌘K, pastille du bouton « Menu ». */
  groups: NavGroup[];
  /** Pages sorties de la barre (Pointages : onglet de Mes temps) avec leur ancienne section : recherche ⌘K, fil d'Ariane. */
  horsBarre: NavGroup[];
}

/**
 * Barre à un niveau d'un espace : `accueil` (vue d'accueil de l'espace), `vues` (écrans ouverts par l'espace ou le profil),
 * `comptesTaches` (pastilles de Mes tâches et Mes approbations, toute la suite).
 */
export function menuBarre(data: Dataset, role: Role, o: { accueil: View; vues: readonly string[]; comptesTaches?: Partial<Record<string, number>> }): MenuBarre {
  const { groupes, comptes } = sansReprises(navGroups(data, role));
  const ajouter = (id: string, n?: number) => { if (n) comptes[id] = (comptes[id] ?? 0) + n; };
  const horsBarre: NavGroup[] = [];
  const restes: NavGroup[] = [];
  for (const [g, items] of groupes) {
    const gardes = items.filter(i => {
      // L'accueil de l'espace (Tableau de bord, Équipe) : déjà la première entrée du tronc.
      if (i.view === o.accueil) { ajouter('home', i.badge); return false; }
      // Pointages : onglet de Mes temps quand l'espace ouvre Mes temps.
      if (i.view === 'pointages' && o.vues.includes('temps')) { ajouter('mytime', i.badge); horsBarre.push([g, [i]]); return false; }
      return true;
    });
    if (gardes.length) restes.push([g, gardes]);
  }
  const entrees = tronc({ accueil: o.accueil, vues: o.vues, comptes: { ...comptes, ...o.comptesTaches } });
  return {
    tronc: entrees,
    sections: restes.map(([label, items]) => ({ label, icon: ICONES_SECTIONS[label] ?? ListIcon, items })),
    groups: [['', entrees], ...restes],
    horsBarre,
  };
}
