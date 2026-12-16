# Coque commune des outils (Norma 2.0, tronc commun des menus 2.4, barre en verre 3.3)

Demande du propriétaire (24 novembre 2026) : « ce qui est commun à tous les outils doit se retrouver à la même place dans
toutes les pages » — affichage clair / sombre, changement de langue, et plus largement le genre d'affichage, les polices,
les tailles de texte, les titres, les barres de choix, les boutons et la place des boutons communs. Puis : « les boutons de
changement de langue et thème clair/sombre alignés l'un au-dessus de l'autre et de même taille ».

La coque est **celle de Keystone** (`src/components/app/shell/`, commit `f412d0e`), la référence de la charte, avec deux
changements voulus : la paire langue / affichage empilée à l'extrémité droite (§ 4) et les actions de la page avant les
outils communs (§ 3). L'audit qui a mené à ce contrat : `AUDIT-2026-11-24.md`.

| Fichier | Contenu |
| --- | --- |
| `nocturne.css` | jetons ajoutés en 2.0 : échelle des textes `--text-*`, mesures de la coque `--shell-*`, `--control-h`, `--touch-target`, `--pref-*`, `--panel-w*` ; en 3.3 : verre `--glass-*`, `--radius-xl`, `--shell-rail-w`, `--shell-float-gap` |
| `coque.css` | **toutes les classes de la coque** (`.coque-…`), en CSS simple : la source du rendu |
| `ds/AppShell.tsx` | `AppShell` (grille, lien d'évitement, tiroir, préférence de la barre), `MobileTopBar`, `useCoque` |
| `ds/Sidebar.tsx` | `Sidebar` (rail, survol, épingle), `PageSearch` (⌘K), `NavList`, `NavSections`, `NavSection`, `NavGroup`, `NavEntry` |
| `ds/nav-mode.ts`, `ds/coque-fr.ts` | comportement de la barre (Norma 3.3, § 2 ter) : règles pures et cookie `atrium-nav` ; français des chaînes de la coque |
| `ds/PageHeader.tsx` | `PageHeader` |
| `ds/HeaderActions.tsx` | `HeaderActions` (menu « Actions » au-delà de trois), `HeaderMenuContext` |
| `ds/HeaderTools.tsx` | `HeaderTools`, `PrefsStack`, `LangSwitch`, `ThemeSwitch`, `StatusDate` |
| `ds/FilterBar.tsx` | `FilterBar`, `FilterGroup`, `FilterLabel`, `FilterNote`, `FilterChips` (onglets : `Segmented`) |
| `ds/Kpi.tsx`, `ds/EmptyState.tsx` | `KpiGrid`, `KpiTile`, `EmptyState` |
| `ds/index.ts` | `SidePanel` = `Drawer` (panneau latéral des formulaires) |
| `ds/base-nav.ts`, `ds/BaseNav.tsx` | tronc commun des menus (Norma 2.4, § 2 bis) : modèle pur et rendu |
| `ds/MyTasks.tsx`, `ds/MyApprovals.tsx`, `ds/TaskParts.tsx`, `ds/task-rules.ts`, `ds/taches-fr.ts` | « Mes tâches » (liste, kanban, calendrier), « Mes approbations », règles pures, français des libellés |

Les composants React posent les classes de `coque.css` ; un outil sans React (Matrix) ou dont le client n'est pas en
Next.js (Cursus, Vite + React : les composants qui n'utilisent pas `next/link` / `next/navigation` s'y reprennent, sinon le
HTML) écrit **le même HTML avec les mêmes classes**. Brancher : `import '@norma/charte/nocturne.css';
import '@norma/charte/touch.css'; import '@norma/charte/coque.css';` dans la mise en page racine (ou trois `<link>`).

## 1. Genre d'affichage et grille

```
┌──────────────┬──────────────────────────────────────────────────────────────────────────────┐
│ barre        │  en-tête de page                                                    [FR|EN] │
│ latérale     │  fil › … · Titre de page   [recherche]  [actions]  [date · aide · 🔔] [☾|☀] │
│ 232 px       │  barre d'outils : onglets · filtres · période · note                         │
│ (sticky,     │                                                                              │
│  100 vh)     │  contenu (blocs : tuiles KPI, cartes, tableaux) — gap 18 px                   │
└──────────────┴──────────────────────────────────────────────────────────────────────────────┘
```

- Application à **barre latérale fixe + colonne de contenu** (`.coque`, grille `var(--shell-sidebar-w) minmax(0,1fr)`), fond
  `--color-bg` avec le halo d'accent en haut à droite. Depuis Norma 3.3 (> 1024 px), la barre est un panneau de verre
  flottant : la colonne vaut sa largeur plus `--shell-float-gap`, et seulement `--shell-rail-w` + l'écart quand la barre
  est en rail (§ 2 ter). Pas de barre d'en-tête globale au-dessus des pages : **chaque page
  porte son en-tête** (`PageHeader`), qui porte les outils communs.
- Contenu `.coque-main` : colonne, `gap: var(--shell-gap)` (18 px), marges `var(--shell-main-pad)` (20 / 28 / 40 px), largeur
  libre (pas de `max-width` de page).
- ≤ 1024 px (tablette et téléphone, un seul point de rupture) : une colonne, barre latérale en tiroir (`--shell-drawer-w`,
  300 px au plus), barre supérieure collante (§ 8), marges `var(--shell-main-pad-compact)`, gap 14 px. Cibles tactiles de
  40 px (`--touch-target`) ≤ 1024 px ou pointeur grossier.
- Impression : la coque disparaît (`aside`, barre supérieure, outils et actions de l'en-tête, `[data-print-hide]`).

## 1 bis. Couleurs : règle 60/30/10 (Norma 3.5)

Décision du propriétaire du 16 décembre 2026 (maquette « Couleurs 60/30/10 », ton « bleu nuit »). Sur un écran courant
(1366 × 768), les couleurs se répartissent ainsi :

| Part | Rôle | Jetons | Où |
| --- | --- | --- | --- |
| ≈ 60 % | dominant | `--color-bg`, `--color-surface` | fond de page, cartes, corps des tableaux, panneaux |
| ≈ 30 % | secondaire | `--color-secondary`, `-secondary-2`, `-secondary-line` | barre latérale (le verre en prend la teinte), bandeau d'en-tête de page, rangée des groupes d'onglets d'un objet, en-têtes de tableau, de colonne de kanban et de calendrier, barre supérieure et tiroir ≤ 1024 px |
| 5 à 10 % | accent | `--color-accent`, texte `--color-on-accent` | entrée de menu, section du rail, segment et puce choisis pleins ; bouton principal plein ; pastilles de compteur ; avatar ; filet de 3 px en haut des tuiles ; tuile principale (`KpiTile lead`, une par page au plus) |

- Le ton secondaire est le bleu nuit de section (`#262a60` en sombre, `#e3e5fb` en clair). Sur lui, un texte prend
  `--color-text`, `--color-neutral-300` ou `--color-neutral-400` (AA dans les deux affichages) : dans les zones
  secondaires, `coque.css` donne à `--color-neutral-500` et `-600` la valeur de `-400`.
- Sur l'accent plein, le texte est `--color-on-accent` (sombre : `#161826`, 5,4:1 ; clair : blanc, 6,3:1).
- Un outil ne colore pas d'autres grandes zones en accent : au-delà de 10 %, la page devient criarde. Les graphiques
  mettent leur série principale en accent et les autres en `--color-secondary-line` ou en gris.

## 2. Barre latérale (`Sidebar`)

De haut en bas, padding 18 / 14 px, gap 14 px ; > 1024 px un panneau de verre flottant (§ 2 ter), ≤ 1024 px le tiroir
(§ 8) :

1. **Marque** (`.coque-brand`) : le **logo de l'outil** en 26 px (`<Sidebar logo={<ToolLogo code="…" />}>`, tuile
   `.coque-logo-mark`, Norma 2.3), puis le nom de l'outil, 16 px (`--text-brand`), poids 500. ≤ 1024 px : bouton × « Fermer
   le menu » à droite ; > 1024 px, le bouton épingle du réglage (§ 2 ter). (Sans `logo`, l'ancien carré de 26 px à bord
   d'accent et glyphe Phosphor de 15 px reste possible.)
2. **Recherche de pages ⌘K** (`PageSearch`, `.coque-pagesearch`) : champ 32 px, 12,5 px, loupe à gauche, `⌘K` à droite
   (`--color-neutral-400`, contraste AA dans les deux affichages, Norma 2.2) ;
   ⌘K / Ctrl+K y met le focus, Entrée ouvre la première page trouvée, Échap vide ; pendant la saisie les résultats
   (page + section) remplacent le menu. **Toujours juste sous la marque.**
3. **Tronc commun des menus** (`BaseNav`, § 2 bis : Accueil, Mes tâches, Mes approbations, une ou deux entrées métier ;
   `NavList` + `NavEntry` pour une entrée fixe de plus) — 13 px, padding 7 / 8 px, rayon 8, icône 16 px,
   `--color-neutral-300` ; page courante `aria-current="page"` : fond `--color-accent-900`, texte `--color-accent-300`
   (> 1024 px : pastille de verre, § 2 ter) ;
   pastille de compte `--color-accent-800` / `--color-accent-100`, 11 px.
4. **Sections par thème** (`NavSections` + `NavSection`) : titre en capitales 10,5 px (`--text-eyebrow`, `--tracking-caps`),
   `--color-neutral-500` (plus clair, `bright`, quand la page courante y est), chevron 11 px, compte et pastille ; ligne de
   contexte en option (projet, CAPEX, site choisi) ; entrées `NavEntry item` ; sous-groupe `NavGroup` (capitales 10 px,
   filet dégradé). Repliables, état gardé par l'outil (cookie).
5. **Pied** (`footer`, `.coque-side-foot`, poussé en bas) : la personne connectée (`.coque-user` : avatar 28 px, nom 13 px,
   rôle 11 px, caret) qui ouvre le menu du compte (rôles, déconnexion) — en démonstration, le même bloc ouvre « Voir en
   tant que ». **Ni la langue ni l'affichage dans la barre latérale.**

Sélecteurs propres à un outil (site de Vigie, CAPEX d'Arche, projet de Keystone) : dans la section qu'ils concernent ou sous
le fil d'Ariane de l'en-tête, jamais à la place des éléments ci-dessus.

## 2 ter. Panneau de verre, rail d'icônes et survol (Norma 3.3)

Validé par le propriétaire le 15 décembre 2026 (maquette « Barre latérale verre liquide ») : « un survol rapide puis un
clic directement sur un des logos ouvre la page liée, un survol avec un arrêt sur le logo pendant un temps court fait le
déploiement automatique. Quand la souris quitte le menu sans cliquer le menu se replie. Globalement ce que je viens de
décrire est le fonctionnement normal, il doit être personnalisable par l'utilisateur. »

**Au-delà de 1024 px seulement** ; ≤ 1024 px, le tiroir du § 8 ne change pas.

- **Panneau de verre** (`coque.css` § 2 ter) : la barre flotte à `--shell-float-gap` (12 px) des bords, rayon
  `--radius-xl` (22 px), fond translucide en dégradé (`--glass-edge` → `--glass-bg` → `--glass-low`) flouté
  (`backdrop-filter: blur(var(--glass-blur)) saturate(170%)`), bord clair d'un pixel (`--glass-edge`), reflet en haut et
  filet bas (`--glass-sink`), ombre `--glass-shade`. Sans `backdrop-filter`, fond opaque `--color-surface`. Champ de
  recherche et pied en verre (`--glass-low`). Un second halo, en bas à gauche, donne au verre de quoi réfracter.
- **Entrée active** : pastille de verre (`--glass-pill`, bord `--glass-edge`, ombre `--glass-pill-shade`), texte
  `--color-text`, icône `--color-accent` : contrastes AA gardés dans les deux affichages.
- **Rail d'icônes** (mode réduit) : `AppShell` pose `.coque.is-rail` (colonne `--shell-rail-w`, 72 px, + l'écart) quand le
  mode n'est pas « toujours déployée » ; `Sidebar` pose `.coque-side.is-narrow` quand la barre est réduite. Réduite :
  icônes centrées ; libellés et nom de la personne lus seulement par les aides techniques (jamais `display: none`) et
  donnés en infobulle (`title` de `NavEntry`) ; compteur devenu un point d'accent ; titres de section devenus un filet
  fin ; ligne de contexte, sous-groupes, nom de l'outil et `⌘K` masqués ; recherche réduite à la loupe (le champ reste
  focusable : le focus déploie). Une entrée du rail doit donc avoir une icône.
- **Déploiement** : la barre prend `--shell-sidebar-w` **par-dessus la page** (position fixe, au-dessus du contenu, sous
  les panneaux latéraux) : le contenu ne bouge pas. Transition de largeur, coupée sous `prefers-reduced-motion`.
- **Comportement** (mode « automatique au survol », le défaut) :
  - souris arrêtée sur la barre pendant le délai (moyen : 450 ms) → déploiement ; souris qui sort → annulation et repli ;
  - survol rapide puis clic sur une icône → la page s'ouvre sans déploiement (l'appui sur un lien annule l'attente, et
    rien ne se déploie avant que la souris quitte la barre) ;
  - écran tactile : pas de survol, un toucher ouvre la page ; l'épingle ouvre le réglage ;
  - clavier : un focus visible dans la barre la déploie, un focus sorti la replie, Échap la replie.
- **Réglage de la personne** : bouton épingle `.coque-pin` en haut de la barre (nommé « Comportement du menu »,
  `aria-expanded`), qui ouvre un menu (`Popover`, `MenuHeader`, `MenuItem`) : « Comportement du menu » — Automatique au
  survol / Toujours déployé / Toujours réduit — et « Délai avant déploiement » — Court (250 ms) / Moyen (450 ms) / Long
  (800 ms). Le choix est gardé dans le cookie **commun à la suite** `atrium-nav` (valeur `<mode>.<délai>`, ex. `auto.450`,
  un an, `path=/`), comme `atrium-theme` : le réglage vaut dans tous les outils.
- **Règles pures** `ds/nav-mode.ts` (sans React) : `NavMode` (`auto` | `open` | `rail`), `NAV_DELAYS`, `NAV_COOKIE`,
  `navPrefOf`, `navPrefFromCookies`, `navPrefFromCookieHeader`, `navPrefCookie`, `isRail`, `isNarrow` ; une valeur inconnue
  donne le défaut. État partagé par `useCoque()` : `navPref`, `setNavPref`, `peek`.
- **Côté outil, rien d'obligatoire** : un outil reprend la copie de Norma et c'est tout. Pour éviter un saut au premier
  rendu, le serveur lit le cookie et le passe à `AppShell` :
  `<AppShell nav={navPrefFromCookies((n) => cookieStore.get(n)?.value)} …>` (sans `nav`, le navigateur lit le cookie après
  le premier rendu). Les chaînes nouvelles ont leur français dans `ds/coque-fr.ts` (`COQUE_FR`), à reporter dans le
  dictionnaire de l'outil comme `TACHES_FR`.
- **Outil en HTML simple** (Matrix, Cursus sans les composants) : sans la classe `is-rail`, la barre reste déployée, en
  verre ; le rail et le survol demandent d'écrire les classes `is-rail` / `is-narrow` et le même comportement.

## 2 quater. Barre à un niveau : une icône par section (Norma 3.4)

Demande du propriétaire (16 décembre 2026) : « Je veux que la barre soit fixe à gauche de l'écran donc si je scroll sur une
page elle ne bouge pas sur son côté gauche de l'écran. Je veux que l'ensemble des icônes tiennent sur une hauteur
d'écran. » Proposition « Menus de la barre latérale » et maquette « Menus de la barre » ; réponses par défaut Q1 à Q5
validées le même jour (« validé pour les réponses par défaut, lance l'intégration dans Norma »).

- **Barre fixe** (> 1024 px) : `.coque-side` est en position fixe dans les **trois** réglages (automatique, toujours
  déployée, toujours réduite) ; la grille garde sa colonne et le contenu est toujours dans la seconde (`.coque > .coque-main`).
  Le défilement de la page ne la déplace jamais. ≤ 1024 px, le tiroir du § 8 ne change pas.
- **Un seul niveau d'icônes** : marque, recherche ⌘K, tronc commun (§ 2 bis : 3 à 5 entrées), puis **une icône par
  section** (5 au plus), puis la personne. Le rail tient sur l'écran de référence **1366 × 768** (Q3) : **12 lignes au
  plus** (`RAIL_MAX_ROWS`) ; `railRows({ base, sections, selectors })` les compte, `railProblem(...)` dit pourquoi une
  barre ne suit pas la règle (à mettre dans un test de l'outil). Un sélecteur gardé dans le rail (site de Vigie) compte une
  ligne. Une section qui n'a qu'une page devient une entrée (`NavEntry`) ; une section vide n'existe pas.
- **Sections** (`RailSections` + `RailSection`, `ds/RailNav.tsx`, après `BaseNav` dans `PageSearch`) : une ligne comme une
  entrée (icône 16 px obligatoire, libellé, pastille, caret), `active` quand la page courante y est.
  - **Barre déployée** (Q4) : accordéon, **une seule section ouverte à la fois**, par défaut celle de la page courante ;
    ses pages (`NavEntry item`) en dessous, retrait 16 px.
  - **Rail** (Q1) : l'icône seule (libellé lu par les aides techniques, infobulle) ; la section de la page courante porte la
    pastille de verre. Un **clic** ouvre le **volet** (`.coque-flyout`) à côté du rail ; en « toujours réduite », un arrêt
    court de la souris sur l'icône (250 ms) l'ouvre aussi ; en « automatique », l'arrêt déploie toute la barre (§ 2 ter) et
    un clic rapide sur l'icône ouvre le volet sans déploiement. Le volet se ferme quand la souris le quitte, par Échap
    (focus rendu à l'icône), par un clic ailleurs, quand on suit un lien, ou quand la barre se déploie. Ouvert au clavier,
    le focus va à sa première page ; Tab au-delà de la dernière le referme.
  - Volet : panneau de verre de 248 px, posé dans `<body>` (le flou du panneau couperait un élément fixe), au-dessus de la
    page (z-index 44), sous les panneaux latéraux et les menus ; titre de la section en capitales, puis ses pages.
  - `before` : ce qui précède les pages dans l'accordéon et le volet — un sélecteur propre à la section (filiale d'Arche).
- **Pages d'un objet en onglets** (Q2) : un projet Keystone ou Ingenium, un CAPEX d'Arche, une installation de Crucible
  n'ont **qu'une icône** dans la barre (elle ouvre la page de synthèse de l'objet courant) ; ses pages sont les onglets
  `ObjectTabs` en haut de la page, sous l'en-tête : une rangée de groupes (soulignée), puis les pages du groupe courant en
  segments (`.coque-seg`, `aria-current="page"`). `activeObjectTab(groups, chemin)` choisit l'onglet (chemin le plus long
  préfixe). Le **sélecteur de l'objet** (projet, CAPEX, installation) est dans l'en-tête de la page, à droite du titre,
  jamais dans la barre.
- **Pied = la personne seule** (Q5) : avatar, nom et rôle ; tout le reste (aide, notes de conception, « Installer »,
  confidentialité, applications reliées, mention bêta, aperçu mobile, lien vers un autre outil) va dans son menu ou dans
  le bouton d'aide de l'en-tête.
- Ce qui quitte la barre n'est jamais perdu : une page sortie du rail reste dans la recherche ⌘K et dans les liens de
  l'accueil de l'outil.
- **Répartition par outil** (sections, onglets, ce qui part dans le menu de la personne) : proposition « Menus de la barre
  latérale » (tableau et fiches par outil), reprise dans le reste à faire de chaque outil (`*-N10`).
- `NavSection` et `NavGroup` restent exportés pendant la transition ; un outil passé à la barre à un niveau ne s'en sert
  plus.

## 2 bis. Tronc commun des menus (Norma 2.4)

Décision du propriétaire (27 novembre 2026) : « le tronc commun des menus n'est pas disponible sur tous les sites. Je veux
dans ce tronc commun les menus suivants : 1- Accueil ; 2- Mes tâches (sous le même format que Teams, un affichage en liste,
un en kanban et un en calendrier) ; 3- Mes approbations. Le minimum est ces trois menus, chaque accueil doit être typé en
fonction de l'outil, et les tâches et approbations doivent montrer toutes les tâches et toutes les approbations qu'un
utilisateur a même si la provenance est d'un autre outil. En fonction de l'outil métier tu peux ajouter un ou deux menus
dans la liste pour ceux qui te semblent les plus importants. » (réponses TA-11, TA-15, TA-16 ; proposition
`propositions/TACHES-ET-APPROBATIONS.md`, plan de déploiement `propositions/DEPLOIEMENT-TRONC-COMMUN.md`).

### 2 bis.1 Le bloc

Premier bloc de la barre latérale, **juste sous la recherche de pages ⌘K**, avant les sections par thème, séparé d'elles par
un filet (`.coque-base-nav`). Rendu par `BaseNav` (`ds/BaseNav.tsx`) d'après le modèle pur `ds/base-nav.ts` :

| # | Entrée (FR / source EN) | Icône Phosphor | Chemin conseillé | Pastille |
| --- | --- | --- | --- | --- |
| 1 | Accueil / Home | `House` | `/` | — |
| 2 | Mes tâches / My tasks | `CheckSquare` | `/my/tasks` | tâches ouvertes de la personne **dans toute la suite** |
| 3 | Mes approbations / My approvals | `Stamp` | `/my/approvals` | approbations ouvertes de la personne dans toute la suite |
| 4–5 | une ou deux entrées propres au métier (§ 2 bis.3) | voir le tableau | voir le tableau | selon l'outil |

- **Même place, même ordre, mêmes icônes, mêmes libellés** dans les onze outils ; les trois premières entrées sont
  toujours visibles (une personne sans tâche voit une liste vide, jamais une entrée absente). Les entrées métier suivent
  les droits de l'outil (`hidden`).
- Chemin : un outil qui a déjà une route la garde (`paths`, ex. Vigie `{ tasks: '/a-faire' }`, Codex
  `{ approvals: '/validations' }`) ; une route en français est permise (`/mes-taches`, `/mes-approbations`).
- Pastilles : `baseCounts` (`ds/task-rules.ts`) sur les lignes de `matrix.pub_taches` de la personne, chaque tâche comptée
  une fois (`outil` + `tache_id`). Aucune pastille à zéro.
- Libellés : sources anglaises traduites par l'outil ; leur français est dans `ds/taches-fr.ts` (`TACHES_FR`), à reporter
  dans le dictionnaire de l'outil.
- Une entrée de l'outil qui faisait double emploi (Keystone « Documents · Codex », Vigie « À faire », Crucible « À décider »,
  Arche « Mes actions » de l'accueil) rejoint une section par thème ou devient la vue « Cet outil » de Mes tâches.
- Matrix (HTML sans React) écrit le même bloc : `<nav class="coque-nav coque-base-nav">` et trois `a.coque-entry`.

### 2 bis.2 Accueil typé selon l'outil

La page `/` de chaque outil est son **accueil métier** (tuiles KPI, listes courtes, liens vers les sections), jamais la
liste des tâches de la suite (c'est « Mes tâches ») ; elle peut montrer un encart « À traiter » (les trois premières tâches
et approbations) qui renvoie à Mes tâches. Contenu (`TOOL_BASE[outil].home`) :

| Outil | Ce que montre l'accueil |
| --- | --- |
| Keystone | mes projets en cours (avancement, alertes, prochain jalon), tâches du jour, approbations en attente, activité récente |
| Codex | documents récents et à réviser, circuits où je suis valideur, échéances de revue et de conservation, recherche documentaire |
| Vigie | tableau de bord QHSE du site choisi : TF1 / TG, jours sans accident, événements récents, actions en retard, échéances |
| Cursus | mon espace RH : soldes de congés, feuille de temps de la semaine, formations et habilitations à échéance, demandes ; l'équipe d'un manager |
| Arche | mes CAPEX (phase DIG-PRODI, prochain jalon, budget et réalisé), jalons G1 / G2 / G3 à venir, alertes du portefeuille |
| Crucible | occupation des moyens d'essais de la semaine, mes réservations, conflits et incidents ouverts |
| Clavis | pour chacun : mes accès et mes demandes ; pour la DSI : comptes à activer, demandes, revues et écarts |
| Matrix | état du serveur commun : outils et publications, publications à appliquer, liens demandés, journal unifié récent |
| Modulus | mes affaires (étape, offre en cours, échéance), offres à revoir, dernières publications du catalogue et des prix |
| Vector | expéditions en cours (prochaine étape, ETA, retard), demandes à trier, documents manquants, incidents |
| Ingenium | « Ma discipline » : entrées attendues bloquantes, livrables à diffuser cette semaine, contrôles de cohérence ouverts, repères P&ID non rattachés, articles à valider ; par projet de l'équipe, avancement des livrables, couverture P&ID et pack ingénierie |

### 2 bis.3 Entrées propres au métier (une ou deux par outil)

Choisies le 27 novembre 2026 d'après le relevé de la proposition (§ 1) : l'objet que la personne suit au quotidien
(« Mes <objets> ») et, quand il existe, le registre ou la vue de pilotage qu'elle ouvre le plus.

| Outil | Entrée 4 | Entrée 5 | Raison |
| --- | --- | --- | --- |
| Keystone | Mes projets (`FolderUser`, `/my/projects`) | Mes tableaux de bord (`Gauge`, `/my/dashboards`) | les deux entrées fixes de Keystone hors tronc commun, déjà utilisées |
| Codex | Documents (`Books`, `/documents`) | Mes documents (`FileText`, `/mes-documents`) | le registre est le cœur de la GED ; « mes documents » = propriétaire ou rédacteur |
| Vigie | Événements (`Siren`, `/evenements`) | Plan d'actions (`ListChecks`, `/actions`) | les deux écrans QHSE les plus ouverts (signalement, suivi des actions) |
| Cursus | Mes temps (`Clock`, `/temps`) | Mes absences (`CalendarX`, `/absences`) | gestes RH quotidiens de chaque salarié (pointage, feuille de temps, congés) |
| Arche | Mes CAPEX (`FolderUser`, `/my/capex`) | Portefeuille (`SquaresFour`, `/portfolio`) | l'objet suivi et la vue groupe / filiale de pilotage |
| Crucible | Planning des moyens (`CalendarDots`, `/planning`) | Mes besoins d'essais (`Flask`, `/my/needs`) | la grille de réservation et la demande de l'équipe projet |
| Clavis | Annuaire (`TreeStructure`, `/directory`) | Mes accès (`Key`, `/account/access`) | l'organigramme (accueil actuel) et ses propres droits |
| Matrix | Publications (`Database`, `/publications`) | Liens entre outils (`FlowArrow`, `/liens`) | les deux décisions que porte Matrix (M-18, M-17) |
| Modulus | Mes affaires (`Handshake`, `/my/deals`) | Catalogue (`Cube`, `/catalogue`) | l'affaire suivie par le commercial et le catalogue des machines standard |
| Vector | Mes expéditions (`Truck`, `/my/shipments`) | Demandes d'expédition (`PaperPlaneTilt`, `/requests`) | l'expédition suivie et la file des demandes à trier |
| Ingenium | Mes projets (`FolderUser`, `/my/projects`) | Référentiel technique (`Gear`, `/reference`) | les projets de l'équipe d'ingénierie de la personne, et les articles, structures et plans que créent les bureaux d'études |

Une entrée métier se change dans Norma (`ds/base-nav.ts` et ce tableau), jamais dans un outil seul.

### 2 bis.4 Mes tâches : liste, kanban, calendrier (comme Teams / Planner)

`MyTasks` (`ds/MyTasks.tsx`) : toutes les tâches de la personne dans toute la suite (`matrix.pub_taches`, contrat
`contrats/taches-v1.md`), dans trois vues choisies par le `Segmented` de la charte dans la barre d'outils, état dans l'URL
(`?vue=liste|kanban|calendrier`, défaut `liste`) ; onglets « Toute la suite » / « Cet outil » (`?portee=`, TA-15) posés
par l'outil dans la même barre.

- **Liste** : groupée (échéance : en retard · aujourd'hui · cette semaine · plus tard · sans échéance · terminées ; ou par
  outil, état, type), triable par colonne (`aria-sort`) ; colonnes tâche (titre, type et référence), outil d'origine (logo
  16 px et nom), échéance (retard en accent **avec** l'icône d'avertissement), état, priorité, « Ouvrir » / « Ouvrir dans
  <outil> ».
- **Kanban** : quatre colonnes À faire · En cours · En attente · Fait (`etat`). Une carte ne se déplace (glisser-déposer,
  ou les boutons « → <colonne> » pour le clavier) **que si l'outil propriétaire ouvre la transition** (`actions` :
  `demarrer`, `suspendre`, `reprendre`, `terminer`) et que l'outil peut agir sur la ligne (`moveAction`) : la sienne, ou une
  autre avec `decision_a_distance` en phase 2 ; sinon la carte est fixe. ≤ 1024 px, les colonnes défilent en largeur.
- **Calendrier** : mois (semaines complètes du lundi au dimanche) ou semaine, tâches à leur échéance, aujourd'hui marqué
  (`aria-current="date"`), période précédente / suivante ; une tâche sans échéance n'y est pas.
- Une source illisible (`matrix.pub_taches_sources`) : bandeau « <outil> : source indisponible » (`SourcesBanner`), jamais
  une erreur de page.

### 2 bis.5 Mes approbations

`MyApprovals` (`ds/MyApprovals.tsx`) : les décisions attendues de la personne dans toute la suite, plus celles décidées
depuis sept jours ; filtres outil (puces), type (liste) et échéance (toutes · en retard · pour cette semaine · sans
échéance). Chaque ligne : outil d'origine, titre (type seul si `sensible` hors de l'outil propriétaire), type et
référence, « en suppléance », échéance, état ou résultat, lien profond. **Approuver / Refuser ne sont rendus que si la
décision peut être prise ici** (`decisionsHere`) : ligne de l'outil lui-même, ou `decision_a_distance` et phase 2 active
(`remote`) ; sinon « Ouvrir dans <outil> ». Le motif d'un refus se saisit dans le panneau latéral de l'outil (`onDecide`).

Les composants ne chargent rien : l'outil leur passe les lignes, le jour de son horloge métier (`today`) et ses rappels
(`onMove`, `onDecide`, `viewHref`).

## 3. En-tête de page (`PageHeader`)

Une ligne `.coque-header` (flex, `align-items: flex-end`, `justify-content: flex-end`, gap 16 px, passe à la ligne si
besoin), **ordre fixe** :

| # | Élément | Mesures |
| --- | --- | --- |
| 1 | **Fil d'Ariane** (`crumbs`, `.coque-crumb`) : section › sous-page › objet ; le nom de l'outil n'y est pas (il est dans la marque) | 12 px, `--color-neutral-400`, séparateur `/` `--color-neutral-600` |
|   | **Titre** (`title`) : le seul `<h1>` de la page, suivi de ses étiquettes (`titleAside` : santé, statut, « Lecture seule ») | 26 px (`--text-title`), poids 500 ; 22 px ≤ 1024 px |
|   | **Sous-titre** en option | 12,5 px, `--color-neutral-400` |
| 2 | **Recherche globale** de l'outil (`search`), quand il en a une | 220 à 360 px, champ 32 px, 12,5 px |
| 3 | **Actions de la page** (`actions`, `primary`, § 3.3) | boutons `sm` |
| 4 | **Outils communs** (`HeaderTools`, ordre fixe) : date de situation · aide / assistant · cloche | date 12 px ; boutons-icônes nommés |
| 5 | **Langue / affichage empilés** (`PrefsStack`, § 4) — **toujours le dernier élément, à l'extrémité droite** | 74 × 56 px |

**Passage à la ligne** (Norma 2.2, relevé sur les en-têtes chargés de Crucible, Keystone et Vigie) : quand les éléments ne
tiennent pas sur une ligne, la seconde ligne (recherche, actions, outils, date, cloche, paire langue / affichage) **reste
alignée à droite** (`justify-content: flex-end`) ; le bloc du titre garde la gauche par sa marge automatique
(`.coque-header-left { margin-right: auto }`), sur une ligne comme sur deux. Un outil ne remet pas
`justify-content: flex-start` ni ne retire cette marge.

Sous l'en-tête : le bandeau « Hors de mon espace · Lecture seule » (`outside`, `.coque-outside`, les actions disparaissent),
puis la **barre d'outils de la page** (`toolbar`, § 5).

### 3.3 Actions de la page

- Toutes les actions de la page sont dans l'en-tête, jamais dans le corps de page (sauf l'action d'une ligne de tableau ou
  d'une carte) : **action principale `primary` = bouton `primary` (contour d'accent), la plus à droite des actions** ;
  autres actions `secondary` à sa gauche ; export (menu CSV / XLSX / PDF) = une action secondaire.
- Au-delà de **trois** boutons en tout : l'action principale reste un bouton, les autres vont dans le menu « Actions »
  (bouton `secondary` ⋮ ▾, à gauche ; `HeaderMenuContext` permet à un bouton d'action de se rendre en ligne de menu).
- Une action qui ouvre un formulaire ouvre un **panneau latéral** (§ 7), fermé au succès.

## 4. Langue et affichage : deux sélecteurs empilés, de même taille

Demande du propriétaire (24 novembre 2026). `PrefsStack` = `LangSwitch` au-dessus de `ThemeSwitch` :

```
 ┌────┬────┐
 │ FR │ EN │   sélecteur de langue   (role="group", aria-label « Langue »)
 ├────┼────┤   écart 4 px (--pref-gap)
 │ ☾  │ ☀  │   affichage sombre | clair (role="group", aria-label « Affichage »)
 └────┴────┘
   36 px × 2 (--pref-opt-w), hauteur 26 px chacun (--pref-h) : 74 × 56 px, bords gauches alignés
```

- **Place** : > 1024 px, dernier élément à droite de l'en-tête de page de **toutes** les pages (bas aligné avec les
  boutons) ; ≤ 1024 px, dernier élément à droite de la **barre supérieure** (celui de l'en-tête est masqué). Jamais dans la
  barre latérale, jamais ailleurs.
- **Même taille** : deux options par sélecteur, de largeur fixe 36 px, hauteur 26 px (au-dessus du minimum de 24 px de
  WCAG 2.5.8, même en tactile : la paire garde sa taille partout). Texte 12 px ; icônes Phosphor `Moon` / `Sun` 14 px.
- **État** : option choisie `aria-pressed="true"`, texte d'accent et liseré intérieur d'accent ; survol 7 % du texte ;
  focus visible (contour d'accent) ; Tab passe d'une option à l'autre, Espace / Entrée choisit.
- **Noms accessibles** : FR / EN portent `lang` et le titre « Français » / « English » ; ☾ / ☀ portent « Affichage sombre » /
  « Affichage clair » (`t('Dark display')`, `t('Light display')`) ; groupes `t('Language')`, `t('Dark / light display')`.
- **Langue** : `LangSwitch onSelect` (Server Action qui pose le cookie de langue de l'outil) puis rafraîchissement. Un outil
  dont l'interface n'existe qu'en français (Vigie, Cursus aujourd'hui) garde **le même bloc**, EN désactivé
  (`available={['fr']}`), jusqu'à ce que son i18n soit en place (Norma § 2).
- **Affichage** : cookie `atrium-theme` (Norma 3.0 ; l'ancien nom reste lu à défaut, `themeFromCookies`), `data-theme` sur `<html>` posé par le serveur (voir `README.md`) ; le
  changement est diffusé (`THEME_EVENT`) pour que les deux copies (en-tête, barre supérieure) restent d'accord.
- HTML simple : `<div class="coque-prefs"><div class="coque-pref" role="group" aria-label="Langue"><button class="coque-pref-opt" aria-pressed="true" lang="fr" title="Français">FR</button>…</div><div class="coque-pref" role="group" aria-label="Affichage">…</div></div>`.

## 5. Barres de choix : onglets, segments, filtres (`FilterBar`)

Sous l'en-tête, une seule ligne `.coque-toolbar` (gap 12 px, passe à la ligne), dans cet ordre :

1. **Onglets / vues de la page** : `Segmented` de la charte avec `href` (état dans l'URL, `?onglet=` / `?vue=`), 12 px,
   padding 4 / 10 px, option choisie en accent avec liseré ; compte 11 px. Pas d'onglets soulignés propres à un outil.
2. **Filtres** : `FilterLabel` (icône d'accent 15 px + 12 px `--color-neutral-400`) puis `FilterChips` (puces à choix
   unique : 12 px, bord `--color-neutral-800`, choisie `--color-accent-900` / bord `--color-accent-700` / texte
   `--color-accent-200`), `Select` de la charte pour une longue liste, champ de recherche de la liste.
3. **Navigation par période** (précédent / période / suivant, `IconButton` 28 px).
4. **Note** à droite (`FilterNote` : « 12 sur 40 », 12 px).

## 6. Textes, titres, boutons, tuiles, tableaux, états vides

- **Police** : Inter servie par l'outil (`fonts/inter.ts`), corps 15 px / 1,55 (`body`), texte d'interface aux jetons :

  | Jeton | Valeur | Usage |
  | --- | --- | --- |
  | `--text-micro` | 10 px | en-tête de menu, compteur de sous-groupe, ⌘K |
  | `--text-eyebrow` | 10,5 px | titres de section du menu, libellé de tuile (capitales, `--tracking-caps` 0,08 em) |
  | `--text-caption` | 11,5 px | sous-ligne de tuile, de cellule, de notification |
  | `--text-small` | 12 px | fil d'Ariane, onglets, puces, filtres, date, sélecteurs langue / affichage |
  | `--text-control` | 12,5 px | champs de recherche, boutons `sm`, lignes de menu, état vide |
  | `--text-ui` | 13 px | entrées du menu, tableaux, panneaux, corps des cartes |
  | `--text-dialog` | 14 px | bouton `md`, corps d'un dialogue |
  | `--text-brand` | 16 px | nom de l'outil |
  | `--text-kpi` / `--text-kpi-lg` | 22 / 24 px | valeur de tuile / tuile d'accueil |
  | `--text-title` / `--text-title-compact` | 26 / 22 px | titre de page |

  Poids : 400, et 500 (`--weight-strong`) pour titres, valeurs et marque ; jamais 600 ou 700 dans la coque. Titres de
  carte : `.card-title` de la charte. Chiffres : `font-variant-numeric: tabular-nums`.
- **Boutons** (`Button`, `.btn`) : `primary` = contour d'accent (jamais rempli), `secondary` = contour `--color-divider`,
  `ghost` = texte d'accent ; tailles `md` (dialogue), `sm` (en-tête et page, la plus courante), `xs`, `row` (ligne de
  tableau) ; bouton-icône `IconButton` 36 / 32 / 28 px **toujours nommé** (`label`). Icônes Phosphor
  `@phosphor-icons/react/dist/ssr` (ou la police `@phosphor-icons/web`), jamais d'autre jeu.
- **Tuiles KPI** (`KpiGrid` / `KpiTile`) : grille `auto-fit minmax(150px, 1fr)`, gap 10 px ; carte `elev-sm`, padding 12 / 14
  px ; libellé en capitales 10,5 px, valeur 22 px (24 px accueil) poids 500, sous-ligne 11,5 px ; alerte = valeur
  `--color-accent-300` **avec** l'icône d'avertissement.
- **Tableaux** : `Table` de la charte (`.table`, 13 px, en-têtes en capitales, survol de ligne) dans `TableScroll` ; actions de
  ligne en bouton `row` à droite ; identifiants `IdText` (12 px, tabulaires).
- **États vides** (`EmptyState`) : `inline` (12,5 px `--color-neutral-500` sous une liste) ou `boxed` (bloc centré,
  `--color-neutral-900`). Une source illisible est un état affiché, jamais une erreur de page (Norma § 5).
- **Notifications éphémères** : `Toast` de la charte, en bas à droite (22 px des bords), 420 px au plus.

## 7. Panneau latéral (`SidePanel` = `Drawer`)

- Tout formulaire s'ouvre dans un panneau à droite par-dessus un voile (60 % du fond) : largeur 640 px (`--panel-w`),
  680 px pour un document (`--panel-w-wide`), 100 vw au plus ; carte `elev-lg`, padding 18 / 22 px, gap 12 px.
- En-tête : identifiant de l'objet (12 px tabulaire) · étiquettes · × (nommé « Fermer ») ; titre `.card-title` dessous.
- Pied : `DialogActions` alignées à droite, « Annuler » (`secondary`) puis l'action (`primary`) ; collant en bas d'un long
  formulaire (`.coque-panel-foot` en HTML simple). Échap, × et le voile ferment ; focus piégé puis rendu ; **fermé au
  succès**. Une confirmation courte (supprimer, motif) peut être un `CenteredModal`.

## 8. Barre supérieure et tiroir (≤ 1024 px)

- `MobileTopBar`, premier élément de `<main>`, collante, fond 88 % flouté, bordure basse : **bouton « Menu »** (secondaire,
  icône liste) · glyphe + nom de l'outil · … · outils (cloche) · **paire langue / affichage** (dernier élément).
- **Une seule cloche visible** (Norma 2.2) : ≤ 1024 px, quand la barre supérieure porte la cloche, celle de l'en-tête de page
  est masquée (`coque.css` : `.coque:has(.coque-topbar .coque-bell) .coque-header .coque-bell { display: none }`) ; un outil
  qui pose sa propre cloche lui donne la classe `.coque-bell` dans les deux places. Sans cloche dans la barre supérieure,
  celle de l'en-tête reste.
- Le bouton ouvre la barre latérale en tiroir (300 px, ombre `lg`, voile ; ni rail, ni survol, ni épingle : § 2 ter) ;
  la page derrière est inerte ; Échap, le voile, × et tout lien suivi le ferment ; le focus revient au bouton. Élargir la fenêtre le ferme.

## 8 bis. Logos des outils (Norma 2.3)

- Un logo par outil du registre, validé par le propriétaire le 25 novembre 2026 : `charte/logos/<code>.svg` (tuile de 64 × 64,
  coins de 14, dégradé propre à l'outil, glyphe blanc). Seule exception à « jamais de couleur en dur » : les couleurs d'un
  logo sont celles de la marque, identiques dans les deux affichages.
- Dans la coque : `ToolLogo` (`charte/ds/ToolLogo.tsx`, généré depuis les SVG) — 26 px dans la marque de la barre
  latérale, 20 px dans la barre supérieure (`<MobileTopBar logo={<ToolLogo code="…" size={20} />}>`, `.coque-topbar-mark`).
- **Favicon** : le SVG de l'outil, recopié de `norma/charte/logos/<code>.svg` (Next.js : `src/app/icon.svg`, ou
  `app/icon.svg` ; une page HTML : `<link rel="icon" type="image/svg+xml" href="…">`). Un ancien `favicon.ico` est retiré.
- Un logo se change ici, jamais dans un outil.

## 9. Ce qui reste propre à chaque outil

Le modèle de navigation (pages, droits, compteurs), le contenu des panneaux de la cloche et de la recherche globale, les
sélecteurs métier (projet, CAPEX, site, installation) et le contenu des pages. Tout le reste — places, tailles, ordre —
suit ce contrat.
