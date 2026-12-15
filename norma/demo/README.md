# Démonstration commune de la suite Atrium — Orvane Industries

**Proposition du 1er décembre 2026, à valider par le propriétaire.** Décision du même jour : recréer une démonstration
fictive **cohérente pour toute la suite**, de taille moyenne, construite **par les vrais flux** entre outils sur le serveur
commun ; remise à zéro des outils métier (Keystone, Arche, Crucible, Modulus, Vector, Ingenium, Codex, Vigie, Cursus) ;
dans Matrix, seuls les référentiels (zones, filiales, sites) sont réécrits ; dans Clavis, seules les personnes fictives
sont remplacées (les comptes administrateurs restent).

Ce dossier est **le référentiel unique** de cette démonstration :

- `orvane.json` — les données (entreprise, structure, personnes et leurs rôles dans chaque outil, clients, catalogue,
  projets, affaires, CAPEX, documents, expéditions, QHSE, RH, essais) ;
- ce `README.md` — les principes, l'ordre de chargement par les flux, ce que chaque outil charge lui-même, les flux qui
  ne peuvent pas encore être rejoués et les décisions attendues ;
- `test/demo.test.mjs` — les contrôles (`npm test`).

Rien n'est encore changé dans les outils : chacun reprendra ce référentiel dans son propre jeu de démonstration (une PR
par dépôt), une fois la proposition validée. Il remplace les jeux actuels, inventoriés par l'audit des workflows du
1er décembre 2026, qui ne concordent pas (sites `site_a` de Vigie et Clavis, matricules différents d'un outil à l'autre,
projets Keystone du prototype sans rapport avec les ventes de Modulus, filiale SMC « partenaire » ici et filiale du
groupe là, organismes et lieux réels, dates figées à des jours différents).

## 1. Principes

1. **Entièrement fictif.** Aucune personne, entreprise, organisme ou projet réel ; les villes réelles ne servent qu'à
   situer les sites. Aucune ancienne appellation de la suite ni le nom de l'entreprise (contrôlé par le test).
2. **Une personne, un identifiant.** Le matricule `EMP-1001` à `EMP-1045` (publié par Cursus, `cursus.pub_salaries`) et
   l'adresse `prenom.nom@atrium.example` (sans accent) sont les mêmes dans tous les outils ; Clavis porte le matricule.
   Une personne n'a qu'une fonction dans le groupe et ses rôles en découlent (plus d'homonymes aux métiers différents).
   Les nouveaux matricules (`EMP-10xx`) ne recouvrent aucun ancien numéro de démonstration : une donnée restée d'avant la
   remise à zéro se repère à son matricule.
3. **Un rôle par personne et par outil**, avec la **clé exacte de l'outil** (`catalogue_roles` donne la clé lue dans
   Clavis). `clavis.pub_acces` ne publie aujourd'hui qu'un rôle par personne et par application (colonne `role`) ; la
   démonstration n'en demande pas plus. Le périmètre (filiale, CAPEX, installation, projet) est une affectation dans
   l'outil, comme le veulent Arche et Crucible.
4. **Chaque rôle de validation de chaque workflow audité est tenu** par au moins une personne (`roles_de_validation`),
   et **le valideur n'est jamais le demandeur** (gates, revues d'offre, études de sécurité, actions vérifiées, clés d'un
   ordre de modification, règles d'exclusion, réservations, idées, absences, formations, articles : contrôlé par le test).
5. **Dates relatives.** Toute date est `J`, `J-30`, `J+45`… par rapport au jour métier de l'outil au chargement (chaque
   outil a une seule horloge, Norma § 4). La démonstration reste vraie quel que soit le jour où elle est chargée ; plus
   de `DEMO_TODAY` figé d'un outil à l'autre.
6. **Numéros attribués par l'outil propriétaire.** Les numéros métier qui portent une année ou un compteur (affaire
   `AF-AAAA-NNNN`, CAPEX `CPX-APM-AAAA-NN`, demande `SR-AAAA-NNNN`, événement `EV-AAAA-NNN`, étude `ES-NNN`, document
   `PID-APM-005-001`…) sont donnés par l'outil au chargement. Le référentiel donne à chaque objet une **clé stable**
   (`cpx.apm-ligne2`, `af.vld-pieces`…) pour les renvois, et la forme du numéro attendu. Seuls sont fixés ici les codes
   choisis par des personnes : sites, filiales, zones, matricules, adresses, codes clients et `code3`, machines,
   options, articles, titres de Cursus, installations et ressources de Crucible. Les codes de projet Keystone
   (`APM-001`…) sont ceux que le chrono donnera s'il est vide et si les projets sont créés dans l'ordre du § 5.
7. **Une source par objet** (Norma § 5) : chaque objet est créé dans l'outil qui le possède et lu ailleurs par les vues
   `pub_` ; jamais recopié dans le jeu d'un autre outil, sauf là où le flux n'existe pas encore (§ 6, et alors par la
   simulation de l'outil lecteur, alignée sur ce référentiel).

## 2. Contenu en chiffres

| Objet | Nombre | Où |
| --- | --- | --- |
| Zones / filiales / sites actifs | 3 / 3 / 6 (+ `marseille` gardé inactif) | `zones`, `filiales`, `sites` |
| Personnes internes (matricule, compte Clavis) | 45 | `personnes` |
| Personnes extérieures | 1 contact du partenaire de Crucible (compte Clavis sans matricule) ; 1 intérimaire et 1 intervenant extérieur (Cursus seulement) | `personnes_exterieures`, `personnes_hors_annuaire` |
| Clients (dont 3 filiales, clients internes) | 12 (7 clients, 5 prospects dont 1 archivé) | `clients` |
| Catalogue | 3 types, 6 machines (1 brouillon), 5 options, 8 articles | `catalogue` |
| Projets Keystone | 8 (dont 1 R&D confidentiel, 1 à deux équipements) + 1 numéro réservé sans projet | `projets`, `numeros_reserves` |
| Affaires Modulus | 11 (8 commandées dont 1 de pièces, 1 offre ferme en attente, 1 en cotation, 1 perdue) | `affaires` |
| CAPEX Arche | 7 : brouillon, cadrage, avant-projet, 2 en exécution, démarrage, clos (+ 4 idées) | `capex`, `idees` |
| Livrables d'ingénierie et documents Codex | 10 livrables + 12 autres documents | `livrables_ingenierie`, `documents` |
| Expéditions Vector | 5 demandes, 4 expéditions (clôturée, livrée avec réclamation, planifiée, en transit), 1 incident | `expeditions` |
| Vigie | 6 événements, 6 actions, 7 études de sécurité, 1 plan de prévention, 1 ordre de modification | `vigie` |
| Cursus | 10 titres, 11 titres détenus (1 expiré, 2 proches de l'échéance), 1 session, 2 absences, 2 présences prévues | `cursus` |
| Crucible | 2 installations, 6 ressources, 1 règle, 2 projets, 4 besoins, 5 réservations, 1 incident, 1 plan de maintenance | `crucible` |

## 3. L'entreprise

**Orvane Industries** (siège à Lyon) conçoit et fabrique des machines et des installations de procédé : unités fixes de
fabrication (**EMP**), unités mobiles de fabrication (**MEMU**), unités de stockage et de pompage (**SPUR**) de produits
en vrac pour les mines et les carrières, et leurs pièces de rechange. Le siège **vend** (Modulus), **conçoit**
(Ingenium), **exécute les projets de machines** (Keystone), **documente** (Codex) et **expédie** depuis Le Havre (Vector).

| Filiale | Zone | Sites | Rôle dans la démo |
| --- | --- | --- | --- |
| APM — Atlas Process Maroc (MAD) | AFN | `kenitra` | usine qui achète ses lignes au groupe : CAPEX ligne 1 (démarrage), ligne 2 (exécution), entrepôt (brouillon) |
| SAI — Sahel Applications Industrielles (XOF) | AFO | `thies`, `kaolack` | CAPEX de Thiès (exécution, deux projets), dépôt de Kaolack (avant-projet, offre ferme reçue) |
| SMC — Sud Méditerranée Caractérisation (EUR) | EUR (à créer) | `smc` | centre d'essais du groupe (laboratoire 67, PDE) : hall d'essais (CAPEX clos), zone pilote (cadrage), client interne du projet R&D confidentiel |

Les clients extérieurs sont des exploitants de mines et de carrières fictifs (Ghana, France, Côte d'Ivoire, Afrique du
Sud, Brésil, Australie, Canada, Kenya, Italie), tous dans les pays de `matrix.pub_pays`.

**Le fil de la démonstration** — une même histoire se lit dans chaque outil :

- APM a ouvert la ligne 2 de Kénitra dans **Arche** ; le besoin d'une unité fixe 40 t/h est publié
  (`arche.pub_besoins_machines`), **Keystone** y répond, **Modulus** envoie l'offre (remise au-delà du seuil : revue de
  la direction commerciale puis de la direction générale) ; la HazOp de **Vigie** est validée avec une réserve, levée par
  une action ; la G2 passe ; la commande crée le projet **APM-005** dans Keystone ; **Ingenium** diffuse le P&ID pour
  construction et dépose les livrables dans **Codex** ; à l'atelier de Lyon, un presque-accident de levage et une NC de
  soudure sont déclarés dans Vigie (Keystone y signale l'avancement de la NC) ; une ECR d'Ingenium devient un ordre de
  modification dans Vigie (pompe 18,5 kW), approuvé par trois clés, et une nouvelle version d'EMP-400 est en brouillon
  dans Modulus ; l'intervention de levage a son plan de prévention et le poste de garde voit l'intervenant prévu par
  Cursus.
- La ligne 1 (projet **APM-001**, en garantie) est en démarrage dans Arche : montée en cadence quotidienne, PSSR validée
  dans Vigie, G3 attendue avec le quitus de la HSE groupe.
- Les trois unités mobiles de Kereba (**KRB-002**) ont été livrées par **Vector** ; une caisse est arrivée enfoncée :
  incident et réclamation dans Vector, réclamation client dans Vigie ; le responsable de chantier affecté par Keystone a
  son SST expiré dans **Cursus** : l'alerte d'habilitation apparaît.
- Veldspar commande des pièces de rechange dans Modulus : la commande réserve le numéro **VLD-009** du chrono de Keystone
  (DK-3) et dépose la demande d'expédition dans Vector (DV-1), en transit par avion.
- Au centre d'essais, le prototype R&D confidentiel **SMC-004** a ses besoins d'essais dans **Crucible**, lus contre ses
  jalons Keystone ; une demande du partenaire Néréis recouvre la sienne au laboratoire 67 (conflit à arbitrer) ; le
  technicien est absent deux jours (Cursus) ; la ressource climatique vient du CAPEX clos de SMC.

## 4. Personnes et rôles

Clés de rôle exactes de chaque outil (Cl Clavis, Mx Matrix, Ks Keystone, Ar Arche, Cr Crucible, Mo Modulus, Ve Vector,
In Ingenium, Cx Codex, Vi Vigie, Cu Cursus) ; tout le monde a le rôle Clavis `user` sauf mention. Les fonctions Codex
(titulaires de `chef_projet`, `resp_qualite`…) et les périmètres complets sont dans `orvane.json`. Les droits sont posés
**dans Clavis** (profil de la fiche, puis ajustements) et lus par les outils dans `clavis.pub_acces`.

| Matricule | Personne | Fonction | Service · site | Manager | Rôles (outil : clé) |
| --- | --- | --- | --- | --- | --- |
| EMP-1001 | Hélène Costa | Présidente-directrice générale | DIR · lyon | — | Ks : director · Ar : ceo (groupe) · Mo : general_management · Cx : validateur · Vi : Direction · Cu : lecture_seule |
| EMP-1002 | Claire Morel | Directrice industrielle groupe | DIR · lyon | EMP-1001 | Mx : Matrix.Lecture · Ar : dir_ig (groupe) · Mo : reader · In : reader · Cr : viewer (entite:ORV) · Cx : validateur · Vi : Direction |
| EMP-1003 | Paul Renaud | Directeur administratif et financier groupe | FIN · lyon | EMP-1001 | Cl : reader · Mx : Matrix.Lecture · Ar : group_cfo (groupe) · Mo : reader · Ve : reader · Cx : validateur |
| EMP-1004 | Sophie Lambert | Directrice HSE groupe | HSE · lyon | EMP-1001 | Ar : group_hse (groupe) · Vi : Direction · Cx : validateur |
| EMP-1005 | Marie Lefebvre | Directrice des projets | PRJ · lyon | EMP-1002 | Ks : director · Ar : copil_member (groupe) · Mo : portfolio_management · Ve : reader · In : reader · Cx : validateur |
| EMP-1006 | Romain Aubert | Chef de projet | PRJ · lyon | EMP-1005 | Ks : pm · Ar : co_dig (capex:cpx.sai-thies) · Ve : requester · In : reader · Mo : reader · Cx : validateur · Vi : Chef de projet |
| EMP-1007 | Sophie Perrin | Cheffe de projet | PRJ · lyon | EMP-1005 | Ks : pm · Ve : requester · In : reader · Cx : validateur · Vi : Chef de projet |
| EMP-1008 | Léa Marchand | Contrôleuse de gestion | FIN · lyon | EMP-1003 | Ks : finance · Ar : controller (filiale:SMC) · Ve : finance · Cu : comptabilite · Cx : collaborateur |
| EMP-1009 | Marion Kerviel | Responsable ingénierie | ING · lyon | EMP-1002 | Ks : depthead · In : engineering_lead · Ar : engineering_pmo (capex:cpx.apm-ligne2, cpx.sai-thies, cpx.sai-kaolack) · Mo : reader · Cx : validateur |
| EMP-1010 | Antoine Girard | Ingénieur procédés, référent ingénierie | ING · lyon | EMP-1009 | Ks : englead · In : engineer (process) · Mo : engineering · Cx : validateur · Vi : Chef de projet |
| EMP-1011 | Julien Wagner | Ingénieur mécanique | ING · lyon | EMP-1009 | Ks : member · In : engineer (mechanical) · Cx : collaborateur · Vi : Salarié |
| EMP-1012 | Samir Haddad | Ingénieur électricité | ING · lyon | EMP-1009 | Ks : member · In : engineer (electrical) · Cx : collaborateur |
| EMP-1013 | Camille Morvan | Automaticienne | ING · lyon | EMP-1009 | Ks : member · In : engineer (automation) · Cx : collaborateur |
| EMP-1014 | Fabien Bertrand | Projeteur | ING · lyon | EMP-1009 | Ks : member · In : designer · Cx : collaborateur |
| EMP-1015 | Gabriel Comte | Responsable qualité | QUA · lyon | EMP-1002 | Ks : quality · Ve : compliance · In : reader · Ar : expert (capex:toutes (spécialité qualité)) · Cx : validateur · Vi : Chef de service |
| EMP-1016 | Claire Bardet | Gestionnaire documentaire | QUA · lyon | EMP-1015 | Ks : member · In : document_controller · Cx : gestionnaire · Vi : Salarié |
| EMP-1017 | Céline Lefèvre | Animatrice QHSE | HSE · lyon | EMP-1004 | Vi : Animateur QHSE · Cu : referent_hse · Ar : expert (capex:toutes (spécialité HSE)) · Cx : collaborateur |
| EMP-1018 | Olivier Blanc | Responsable atelier et chantiers | CHA/CHA-ATELIER · lyon | EMP-1002 | Ks : depthead · Ar : expert (capex:toutes (spécialité opérations)) · Cx : validateur · Vi : Chef de service |
| EMP-1019 | Lucas Fabre | Responsable de chantier | CHA/CHA-ATELIER · lyon | EMP-1018 | Ks : member · Cx : validateur · Vi : Chef de projet |
| EMP-1020 | Thierry Nguyen | Monteur-ajusteur | CHA/CHA-ATELIER · lyon | EMP-1018 | Ks : member · Vi : Salarié + CSE |
| EMP-1021 | Nadia Ferrand | Responsable ressources humaines | RHU · lyon | EMP-1001 | Cl : access_manager (sites:kenitra, thies, kaolack, smc) · Cu : rh_admin · Cx : validateur |
| EMP-1022 | Mathieu Roussel | Responsable achats et logistique | ACH · lyon | EMP-1003 | Ks : procurement · In : reader · Cx : validateur |
| EMP-1023 | Élise Garnier | Responsable des expéditions | ACH/ACH-LOG · le_havre | EMP-1022 | Ve : manager · Ks : logistics · Cx : collaborateur |
| EMP-1024 | Hugo Leclerc | Coordinateur logistique | ACH/ACH-LOG · le_havre | EMP-1023 | Ve : coordinator · Ks : logistics · Vi : Salarié |
| EMP-1025 | Léo Martin | Magasinier-emballeur | ACH/ACH-LOG · le_havre | EMP-1023 | Ve : packing · Vi : Salarié + CSE |
| EMP-1026 | Sophie Vidal | Directrice commerciale | COM · lyon | EMP-1001 | Mo : sales_director · Ar : copil_member (groupe) · Ve : reader · Cx : validateur |
| EMP-1027 | Julien Faure | Chargé d'affaires | COM · lyon | EMP-1026 | Mo : sales · Ve : requester · Ks : member · Cx : collaborateur |
| EMP-1028 | Camille Arnaud | Chiffreuse | COM · lyon | EMP-1026 | Mo : estimator · Cx : collaborateur |
| EMP-1029 | Marc Delorme | Responsable des systèmes d'information | DSI · lyon | EMP-1003 | Cl : admin · Mx : Matrix.Administrateur · Ks : director · Ar : admin (groupe) · Cr : admin (global) · Mo : admin · Ve : admin · In : admin · Cx : gestionnaire · Vi : Direction · Cu : rh_admin |
| EMP-1030 | Yasmine Aït-Saïd | Directrice R&D | RDI · lyon | EMP-1001 | Cr : rd_director (global) · Ks : depthead · In : reader · Cx : validateur |
| EMP-1031 | Mehdi Kaci | Chef de projet R&D | RDI/RDI-ESSAIS · smc | EMP-1030 | Ks : pm · Cr : project_lead (projet:SMC-004) · Cx : validateur · Vi : Chef de projet |
| EMP-1032 | Hélène Marchal | Directrice générale de SMC | DIR · smc | EMP-1002 | Ar : sponsor (filiale:SMC) · Cr : viewer (entite:SMC) · Cx : validateur · Vi : Direction |
| EMP-1033 | Antoine Leroy | Coordinateur des moyens d'essais | RDI/RDI-ESSAIS · smc | EMP-1032 | Cr : coordinator (installations:LAB67, PDE) · Ar : project_lead (capex:cpx.smc-hall, cpx.smc-pde) · Cx : collaborateur |
| EMP-1034 | Sandrine Roux | Responsable du laboratoire 67 | RDI/RDI-ESSAIS · smc | EMP-1032 | Cr : facility_manager (installation:LAB67) · Cx : collaborateur |
| EMP-1035 | Damien Petit | Responsable du PDE | RDI/RDI-ESSAIS · smc | EMP-1032 | Cr : facility_manager (installation:PDE) · Vi : Chef de service |
| EMP-1036 | Nathalie Perret | Responsable sécurité pyrotechnique | HSE · smc | EMP-1032 | Cr : safety (global) · Vi : Animateur QHSE |
| EMP-1037 | Julien Masson | Technicien d'essais | RDI/RDI-ESSAIS · smc | EMP-1035 | Cr : technician (installations:LAB67, PDE) · Vi : Salarié |
| EMP-1038 | Youssef El Amrani | Directeur des zones Afrique | DIR · kenitra | EMP-1002 | Ar : zone_director (zones:AFN, AFO) · Mo : reader |
| EMP-1039 | Karim Benali | Directeur général d'APM | DIR · kenitra | EMP-1038 | Ar : sponsor (filiale:APM) · Vi : Chef de service |
| EMP-1040 | Leïla Bennani | Cheffe de projet CAPEX | PRJ · kenitra | EMP-1039 | Ar : project_lead (capex:cpx.apm-ligne1, cpx.apm-ligne2, cpx.apm-entrepot) |
| EMP-1041 | Salma Tazi | Contrôleuse de gestion | FIN · kenitra | EMP-1039 | Ar : controller (filiale:APM) |
| EMP-1042 | Moussa Ndiaye | Directeur général de SAI | DIR · thies | EMP-1038 | Ar : sponsor (filiale:SAI) |
| EMP-1043 | Fatou Sarr | Cheffe de projet CAPEX | PRJ · thies | EMP-1042 | Ar : project_lead (capex:cpx.sai-thies, cpx.sai-kaolack) |
| EMP-1044 | Ibrahima Fall | Contrôleur de gestion | FIN · thies | EMP-1042 | Ar : controller (filiale:SAI) |
| EMP-1045 | Aminata Diop | Responsable HSE | HSE · kaolack | EMP-1042 | Ar : expert (capex:cpx.sai-thies, cpx.sai-kaolack (spécialité HSE)) · Vi : Animateur QHSE |

Personnes extérieures : **Isabelle Fournier** (Néréis Composites, partenaire du laboratoire 67), compte Clavis sans
matricule, rôle Crucible `partner` ; **Rachid Chraibi** (intérimaire, `I00101`) et **Franck Dubreuil** (intervenant de
l'entreprise extérieure du plan de prévention, `E00201`) n'existent que dans Cursus (poste de garde de Vigie).

Couverture des validations : Keystone (directeur, chef de projet, membre, qualité, référent ingénierie, achats), Arche
(CEO, direction industrielle, DAF et HSE groupe, COPIL, directeur de zone, sponsors, chefs de projet, contrôleurs,
experts qualité, HSE et opérations), Crucible (directrice R&D, coordinateur, sécurité, responsables d'installation,
technicien, partenaire), Modulus (direction commerciale, direction générale, ingénierie, chargé d'affaires), Vector
(responsable, coordinateur, conformité, demandeurs, finance), Ingenium (responsable ingénierie, ingénieurs des quatre
disciplines, projeteur, gestionnaire documentaire, administrateur), Codex (gestionnaire, validateurs titulaires des
fonctions, collaborateurs), Vigie (animateurs QHSE, direction, chefs de service et de projet, salariés, deux membres du
CSE), Cursus (administratrice RH, référente HSE, comptabilité ; les managers viennent des fiches), Clavis
(administrateur, gestionnaire d'accès, managers directs), Matrix (administrateur).

## 5. Ordre de chargement par les vrais flux

Chaque outil charge **lui-même** ce qu'il possède (son jeu de démonstration, réécrit d'après `orvane.json`), puis les
autres le lisent par les vues `pub_` ou reçoivent ses écritures par API / fonction `pub_`. Les dépendances croisées
(un besoin d'Arche appelle une offre de Modulus, qui appelle la G2 d'Arche…) imposent de charger **Arche, Modulus et
Keystone en deux temps**, ce qui précise l'ordre envisagé (Matrix → Clavis → Cursus → Modulus → commande → DK-3 →
Keystone → Ingenium → Codex → Vector → Vigie → Arche → Crucible).

| Étape | Outil | Il charge lui-même | Il reçoit ou lit (flux) | Il publie ou envoie (flux) |
| --- | --- | --- | --- | --- |
| 0 | tous | remise à zéro des outils métier ; Clavis retire les personnes fictives ; Matrix garde publications et liens | — | — |
| 1 | Matrix | zones (dont EUR), filiales, sites, responsables et unités de l'organigramme (écran Référentiels, administrateur) | — | `matrix.pub_zones`, `pub_filiales`, `pub_sites`, `pub_organigramme`, `pub_pays` |
| 2 | Clavis | 45 personnes (import `/directory/import` : matricule, nom, adresse, fonction, service, site, manager), profils, activation, droits ajustés (`roles` du référentiel), compte du partenaire | sites de Matrix | `clavis.pub_personnes`, `pub_acces` ; connexion de tous les outils |
| 3 | Cursus | fiches et équipes (managers du référentiel), organismes, titres, titres détenus, session, absences, présences prévues, intérimaire et intervenant extérieur | sites et organigramme de Matrix ; droits RH par `clavis.pub_acces` | `cursus.pub_salaries`, `pub_titres`, `pub_titres_detenus`, `pub_absences`, `pub_presences_prevues` |
| 4 | Modulus (1er temps) | catalogue (types, machines, options, nomenclatures types, grilles), registre des clients et prospects, sites et contacts | droits par `clavis.pub_acces` | `modulus.pub_clients` |
| 5 | Arche (1er temps) | idées, CAPEX ouverts et leurs phases jusqu'à la G1, budgets (soumis par le chef de projet, validés par le contrôleur), besoins machines soumis | sites, filiales, zones de Matrix ; droits par Clavis | `arche.pub_capex`, `pub_besoins_machines` |
| 6 | Keystone (1er temps) | catalogue de machines aligné sur Modulus (DEMO-5) | clients de Modulus (K-4) ; besoins d'Arche | réponses aux besoins `RB-nnn` (`keystone.pub_reponses_besoins`) |
| 7 | Modulus (2e temps) | affaires, cotations, offres (revue par la direction commerciale, puis la direction générale au-delà du seuil), commandes, configurations vendues, offre perdue, retours de projet | besoins d'Arche cités dans l'affaire | commande de pièces : réservation du numéro `VLD-009` (**DK-3**, `POST /api/v1/project-numbers` de Keystone) et demande d'expédition (**DV-1**, `POST /api/v1/shipment-requests` de Vector) ; `pub_commandes_pieces` |
| 8 | Keystone (2e temps) | 8 projets dans l'ordre du chrono (`APM-001` … `ELA-008`), équipements, équipes, jalons, affectations, achats, livrables client, ITP, demandes de changement | clients de Modulus ; titres de Cursus (alertes d'affectation) ; NC de Vigie | `pub_projets`, `pub_equipes_projets`, `pub_equipements_projet`, `pub_jalons`, `pub_jalons_projets`, `pub_affectations`, `pub_numeros_projets` |
| 9 | Ingenium | registre d'ingénierie, P&ID, articles (dont l'article à valider), nomenclatures par équipement, plans, dossier CE, revues | projets, équipes, équipements de Keystone ; catalogue vendu de Modulus | livrables déposés dans Codex (`POST /api/documents`) ; ECR vers Vigie (`vigie.pub_creer_demande_modification`) ; `pub_articles`, `pub_nomenclatures` |
| 10 | Codex | procédures, modèles, fonctions et titulaires, circuits ; mise en vigueur des révisions | dépôts d'Ingenium, d'Arche, de Cursus ; projets de Keystone (confidentialité) | `codex.pub_documents`, `pub_revisions_document`, `pub_validations` |
| 11 | Vector | partenaires de transport, demandes des projets, expéditions, RFQ, incident et réclamation, preuves de livraison (références Codex) | demande de pièces de Modulus (étape 7) ; projets et équipes de Keystone | `vector.pub_expeditions`, `pub_demandes`, `pub_colis` |
| 12 | Vigie | sites suivis, entreprises extérieures, plan de prévention et permis, événements, actions, études de sécurité, ordre de modification | personnes, titres et présences de Cursus ; projets et affectations de Keystone ; documents de Codex ; ECR d'Ingenium ; avancement de NC de Keystone (`pub_signaler_avancement_nc`) | `vigie.pub_etudes_securite`, `pub_non_conformites`, `pub_ordres_modification` |
| 13 | Arche (2e temps) | G2 (critère « offre ferme » lu chez Keystone / Modulus, études de Vigie), exécution, K3, montée en cadence, G3 attendue, clôture et post-audit du CAPEX de SMC, REX | études de Vigie, projets et réponses de Keystone, documents de Codex | dossiers figés déposés dans Codex ; `pub_rampup`, `pub_rex_v2` |
| 14 | Crucible | entités (dont le partenaire), installations, ressources, règle validée, projets, besoins, réservations, incident, plan de maintenance | projets et jalons de Keystone, absences et titres de Cursus, contrôles de Vigie, documents de Codex, sites de Matrix | `crucible.pub_moyens`, `pub_reservations` |

**Dates des objets créés par un flux d'écriture.** Un flux d'écriture (API, fonction `pub_`) crée l'objet au jour du
chargement : la commande de pièces, la réservation DK-3, la demande d'expédition, les dépôts dans Codex, l'ECR et
l'avancement de NC sont datés `J` même si le référentiel les situe quelques jours avant. Les objets du passé (projets,
CAPEX, gates, événements, réservations) sont posés par le chargeur de l'outil propriétaire avec leur date relative ;
les liens entre outils passent ensuite par les vues `pub_`, qui ne dépendent pas de la date (DEMO-9).

## 6. Ce que chaque outil met dans son jeu de démonstration

| Outil | Créé par l'outil (son jeu de démonstration) | Arrive par un flux (ne pas le semer) |
| --- | --- | --- |
| Matrix | zones, filiales, sites, responsables et unités (étape 1) | — |
| Clavis | personnes, profils, droits, comptes extérieurs | (prévu) arrivées et départs lus dans Cursus |
| Cursus | salariés, équipes, titres, détentions, sessions, absences, présences | — (Cursus fait foi pour les personnes) |
| Modulus | catalogue, clients, contacts, affaires, offres, commandes, cotations | besoins d'Arche (cités par clé) |
| Arche | idées, CAPEX, budgets, besoins, gates, montée en cadence, clôture, délégation | réponses de Keystone, études de Vigie, projets de Keystone ; plus aucune ligne simulée qui contredise le référentiel |
| Keystone | réponses aux besoins, projets, équipes, jalons, affectations, achats, livrables, ITP, changements | clients (Modulus), numéros réservés (DK-3), NC et ECO (Vigie, en lecture) ; **aucune expédition propre** (Vector) ni article d'ingénierie (Ingenium) |
| Ingenium | registre, P&ID, articles, nomenclatures, plans, CE | projets, équipes, équipements (Keystone) ; catalogue vendu (Modulus) |
| Codex | procédures, modèles, fonctions, titulaires, circuits | livrables (Ingenium), dossiers figés (Arche), attestations (Cursus) |
| Vector | partenaires, demandes des projets, expéditions, incident | demande de pièces (Modulus) |
| Vigie | sites suivis (codes de Matrix), entreprises extérieures, plans, événements, actions, études, ordres de modification | personnes et titres (Cursus), projets (Keystone), documents (Codex), ECR (Ingenium), avancement des NC (Keystone) |
| Crucible | entités, installations, ressources, règles, besoins, réservations, incidents, maintenance | projets et jalons (Keystone), absences et compétences (Cursus), contrôles (Vigie) |

## 7. Flux qui ne peuvent pas encore être rejoués, et comment la démonstration les remplace

| # | Flux | État (audit du 1er déc. 2026) | Remplacement dans la démonstration |
| --- | --- | --- | --- |
| F1 | Commande Modulus → création du projet Keystone | absent : Keystone ne lit pas `modulus.pub_configurations_vendues` | le chef de projet crée le projet dans l'assistant de Keystone, client lu dans Modulus (K-4), référence de la configuration vendue saisie, dans l'ordre du § 5 (codes attendus) |
| F2 | Clients Modulus → Keystone (K-4) | construit ; lien Matrix M-3 (`keystone_app` → `modulus.pub_clients`) à appliquer | appliquer M-3 avant la démo ; sinon `MODULUS_SOURCE=simulation` avec une simulation réécrite d'après `clients` |
| F3 | Besoin Arche → affaire Modulus | absent : Modulus ne lit pas `arche.pub_besoins_machines` | Keystone répond au besoin (K-02, `RB-nnn`) ; le chargé d'affaires saisit la référence du besoin dans l'affaire |
| F4 | Études de Vigie → Arche (`vigie.pub_etudes_securite`) | publication en brouillon chez Matrix | Matrix applique la publication (VG-01 à VG-05) avant la démo ; sinon `ARCHE_VIGIE=simulation` avec les 7 études du référentiel (plus `ESP-…`) |
| F5 | Tâches et approbations de toute la suite (`<outil>.pub_taches`, `matrix.pub_taches`) | aucune vue au dépôt de Matrix | chaque outil montre ses propres « Mes approbations » ; « Mes tâches » commun présenté plus tard |
| F6 | Arrivées Cursus → Clavis (DM-3) | brouillon | personnes importées dans Clavis par fichier, construit depuis `personnes` (mêmes matricules) |
| F7 | Rôles d'Arche et de Crucible donnés par Clavis | catalogue de Clavis sans `ceo`, `dir_ig`, `group_cfo`, `group_hse`, `zone_director`, `sponsor`, `co_dig` (Arche) ni `partner` (Crucible) ; un seul `role` dans `pub_acces` | DEMO-2 : compléter le catalogue de Clavis ; à défaut, Arche et Crucible en démonstration avec droits tenus dans l'outil (`*_ACCESS_FROM_CLAVIS` off) |
| F8 | Membres du CSE (Vigie) | Clavis ne publie pas `Vigie.CSE` à Vigie | réglage de démonstration de Vigie (`DEMO_CSE_PEOPLE` = EMP-1020, EMP-1025) |
| F9 | Dépôts dans Codex (Arche CX-03, Ingenium, Cursus lot 16) | construits, éteints par défaut (jetons, `CODEX_CAPEX`, `INGENIUM_CODEX`) | les allumer avec des jetons de démonstration ; sinon Codex crée ces documents avec l'alias du livrable |
| F10 | Reprise de l'ingénierie de Keystone (`keystone.pub_reprise_*`) | publications temporaires prévues | inutile après la remise à zéro : Ingenium démarre basculé (DEMO-6) |
| F11 | ECR Ingenium / Codex → Vigie (`vigie.pub_creer_demande_modification`) | liens d'exécution non préparés (`ingenium_app`) ou prévus (`codex_app`) | lien d'exécution à demander à Matrix ; sinon l'ECR est saisie dans Vigie, origine « ingenium » |
| F12 | Avancement d'une NC par Keystone (`vigie.pub_signaler_avancement_nc`) | fonction construite, lien Matrix prévu | sinon l'animatrice QHSE fait avancer la NC dans Vigie |
| F13 | Expéditions Vector → Keystone (`vector.pub_expeditions`, `pub_colis`) | prévu | Keystone ne montre pas les expéditions dans la démo et n'en sème aucune |
| F14 | Suspensions d'essais Vigie → Crucible (`vigie.pub_suspensions_essais`, M-21) | prévu | pas de suspension dans la démo |
| F15 | Salariés v2 et présences prévues de Cursus (`pub_salaries` v2, `pub_presences_prevues`) | brouillon | Matrix applique les publications ; sinon le poste de garde de Vigie reste vide sur le serveur |
| F16 | Pièces Modulus → Vector (DV-1) | construit ; `MODULUS_VECTOR=api`, `VECTOR_API_TOKENS` à poser | sinon `MODULUS_VECTOR=simulation` et la demande saisie dans Vector avec `source_ref` modulus |
| F17 | Équipes de projet Keystone (`pub_equipes_projets`) pour Codex, Crucible, Ingenium, Vigie, Vector, Modulus | prévu chez Matrix | à appliquer : sans elle, le projet confidentiel `SMC-004` n'est vu correctement que dans Keystone |

## 8. Décisions attendues du propriétaire

Reprises comme questions `norma:DEMO-1` à `norma:DEMO-9` de `decisions/norma.json` (page « Suivi Atrium ») ; la
proposition s'applique tant qu'il n'y a pas d'autre réponse.

1. **DEMO-1** — Valider le référentiel (taille, histoire, personnes, clients, projets, CAPEX).
2. **DEMO-2** — Rôles d'Arche et de Crucible hors du catalogue de Clavis (F7) : compléter le catalogue de Clavis et
   publier tous les rôles (DM-1), plutôt que des droits tenus dans l'outil pour la démo.
3. **DEMO-3** — SMC devient une filiale du groupe, « Sud Méditerranée Caractérisation », dans une zone EUR créée dans
   Matrix ; le partenaire du laboratoire 67 est une entreprise extérieure fictive (Néréis Composites).
4. **DEMO-4** — SAI renommée « Sahel Applications Industrielles » (son activité agricole ne cadre pas avec les machines
   achetées au groupe).
5. **DEMO-5** — Un seul catalogue de machines, celui de Modulus (EMP-200, EMP-400, MEMU-50, MEMU-80, SPUR-30, MEMU-120) ;
   le catalogue de Keystone prend les mêmes codes (les anciens EMP-40T, MEMU-16, SPUR-2X sortent de la démo).
6. **DEMO-6** — Ingenium démarre « basculé » : aucune donnée d'ingénierie dans Keystone, rien à reprendre.
7. **DEMO-7** — Organigramme de Matrix : responsables renseignés et trois unités ajoutées (`CHA-ATELIER`, `ACH-LOG`,
   `RDI-ESSAIS`), au-delà des zones, filiales et sites ; `marseille` gardé inactif.
8. **DEMO-8** — Nouveaux matricules `EMP-1001` à `EMP-1045` (plutôt que la reprise des `EMP-0025`… du référentiel commun
   de Cursus), pour repérer toute donnée d'avant la remise à zéro.
9. **DEMO-9** — Les objets créés par un flux d'écriture sont datés du jour du chargement (§ 5).

## 9. Suite

Après validation : une PR par outil réécrit son jeu de démonstration d'après `orvane.json` (et retire ses simulations
contradictoires : `keystone-demo.ts` et `vigie/demo.ts` d'Arche, `matrix/simulation.ts` et `modulus/simulation.ts` de
Keystone, substituts de Vigie, personas de chaque outil) ; Matrix applique les référentiels (étape 1) et les liens
prévus (F2, F4, F11, F12, F15, F17) ; le chargement suit le § 5 sur le serveur commun. Le fichier est distribué avec la
copie de Norma (`norma/demo/orvane.json`), pour que les jeux de démonstration le lisent au lieu d'en recopier le contenu.
