# Échanges de Cursus avec les autres outils

Inventaire demandé par la décision M-17 de Matrix (demande M-17 de `REQUESTS.md`, 30 octobre 2026), relevé le
1er novembre 2026 sur le code (lot 12, socle), mis à jour le 2 novembre 2026 pour la décision M-18 (Matrix définit et
applique les vues `pub_` des outils, les liens et les droits d'écriture). Règles R2 à R5 : `docs/ARCHITECTURE.md`, « Échanges avec les autres
outils », et `docs/demandes/LISEZ-MOI.md`. À tenir à jour à chaque nouvel échange.

Bilan : **aucun accès non conforme côté Cursus**. Cursus ne lit aucune table d'un autre schéma, n'écrit dans aucun autre
schéma ; ses vues `pub_`, créées par ses migrations publiées, sont reprises puis gérées par Matrix (M-18), et aucune
migration nouvelle n'y touche (`tests/m18-publications.test.ts`). Deux points sont à signaler à Matrix (fin du document).

## 1. Lectures SQL vers d'autres schémas (R2)

| Objet lu | Par quoi | État | Conformité |
| --- | --- | --- | --- |
| `matrix.pub_sites` (D14, sites de rattachement) | Table locale `sites`, cache tenu à la main par le service RH (Référentiels → Entités et sites, lot 11) ; aucun accès SQL | Aucune requête vers le schéma `matrix` | Conforme ; une synchronisation automatique lira `matrix.pub_sites` (vue `pub_`) |
| `matrix.pub_organigramme` (D15, unités) | Code d'unité saisi à la main (`equipes.unite_code`, `employes.unite_code`) ; aucun accès SQL | Aucune requête vers le schéma `matrix` | Conforme ; même remarque |
| `matrix.pub_entites` (proposée, `docs/demandes/matrix-lot11-entites.md`) | Table locale `entites` en attendant | Demande à valider | Conforme : la proposition lit une vue `pub_` de Matrix |
| `clavis.pub_acces` (connexion par Clavis, 24/11/2026) | `lireAccesClavis` (`server/src/integrations/clavis/acces-clavis.ts`) : à la connexion et au plus toutes les minutes pendant la session, avec `CURSUS_ACCES_CLAVIS=on` ; vue illisible : accès refusé | Lien de lecture `cursus_app` (dépôt des publications de Matrix, Matrix#92) | Conforme (vue `pub_`) |
| `codex.pub_types_document` (lot 16, catégories des pièces) | `lireTypesCodex` (`server/src/integrations/codex/pieces-codex.ts`) : contrôle avant d'accepter le stockage « Codex », après `to_regclass` et `has_table_privilege` (vue absente ou non accordée : choix refusé, jamais une erreur) | Lien de lecture `cursus_app` demandé à Matrix (Matrix#87) ; `codex.pub_documents` demandé aussi, pas encore lu | Conforme (vue `pub_`) |

Relevé : aucune requête du code (`server/src`) ne nomme un schéma `matrix`, `keystone`, `vigie`, `crucible` ou `arche` ; le
schéma `codex` n'est lu que par sa vue `codex.pub_types_document` (lot 16, ligne ci-dessous) ; sur le serveur commun, le pool de Cursus travaille dans le schéma `cursus` (`search_path`).

## 2. Écritures chez un autre outil (R4)

| Échange | Moyen | Conformité |
| --- | --- | --- |
| Cursus → Keystone : décisions sur les demandes de déplacement, heures validées sur les projets, absences validées ou annulées (période seule), verdicts Go / No Go modifiés | API de Keystone `POST ${KEYSTONE_URL}/api/cursus/v1/evenements` (jeton, `Idempotency-Key`), par la file `envois` (`server/src/integrations/keystone/keystone.ts`, `server/src/envois.ts`) | Conforme (API) |
| Cursus → Matrix : déclaration du schéma de la base (catalogue `matrix.schema/1`) | API de Matrix `POST ${MATRIX_URL}/api/declarations` (`server/src/integrations/matrix/matrix.ts`), au démarrage, jamais bloquant | Conforme (API) |
| Cursus → Codex : pièces justificatives (lot 16, décision du 10/11/2026 : tous les documents dans Codex ; contrat livré par Codex#38 le 26/11/2026, CU-037) | API de Codex : `POST ${CODEX_URL}/api/documents` (jeton `CODEX_CURSUS_TOKEN`, signature HMAC `CODEX_CURSUS_SECRET` facultative, type `DPE`, `category`, `subjectMatricule`, `sha256`, `sourceRef` `cursus:piece/<id>` rejouable), lecture `GET …/{id}/file` (empreinte `X-Codex-SHA256` contrôlée) et destruction `POST …/{id}/destroy` (motif `retrait` / `conservation` / `effacement`) ; client `server/src/integrations/codex/codex-documents.ts`, versement `server/src/integrations/codex/pieces-codex.ts`, Codex simulé `codex-simule.ts` (`CODEX_SIMULATION=1`, hors production). Stockage « Codex » refusé tant que Codex n'est pas raccordé et que ses catégories manquent ; aucune pièce réelle versée aujourd'hui | Conforme (API) |
| Cursus → Vigie, Crucible, Arche | Aucun envoi | — |

Hors du groupe (ni schéma ni outil de la suite Atrium) : e-mails par Microsoft Graph, notifications push par les services des
navigateurs, connexion Microsoft Entra ID, fichier d'import de Sage Paie téléchargé par la paie.

### Où vivent les connecteurs (Norma § 5, 24/11/2026)

Un dossier par outil sous `server/src/integrations/` : `clavis/` (`acces-clavis.ts` : droits lus dans `clavis.pub_acces`),
`codex/` (`codex-documents.ts` client de l'API, `codex-simule.ts` Codex simulé, `ged.ts` dépôt des pièces versées, `pieces-codex.ts` versement et lecture
de `codex.pub_types_document`), `keystone/` (`keystone.ts` messages sortants par la file `envois`, `keystone-entrant.ts`,
`keystone-routes.ts` et `filtre-keystone.ts` pour l'API entrante, `keystone-verdicts.ts`), `matrix/` (`matrix.ts` :
déclaration du schéma) ; hors du groupe : `microsoft/` (`email.ts`, e-mails par Graph), `push/` (`push.ts`, Web Push),
`sage/` (`sage.ts`, mode de transmission de la paie). La connexion (`server/src/microsoft.ts`, OpenID Connect par Clavis
ou Entra ID) et les files d'envoi communes (`server/src/envois.ts`, `server/src/envois-push.ts`) restent à part.

**Source illisible = état affiché, jamais une erreur de page** : `clavis.pub_acces` illisible refuse l'accès (Norma § 6) ;
registre de Codex illisible : choix du stockage « Codex » refusé avec son motif ; Codex injoignable au versement : arrêt,
nouvel essai au passage suivant ; pièce versée que Codex ne sert pas (injoignable, refus, raccordement absent) : réponse
503 « Codex (espace documentaire) est indisponible… » (`CODEX_ILLISIBLE`, `server/src/pieces-routes.ts`, jusqu'au
24/11/2026 une erreur interne 500) ; Keystone et e-mails : file d'envoi, état visible dans Paramètres → Envois ; Matrix :
déclaration jamais bloquante.

## 3. Écritures d'un autre outil chez Cursus

| Échange | Moyen | Conformité |
| --- | --- | --- |
| Keystone → Cursus : projets, chantiers, affectations, tâches, demandes de déplacement ; lecture de l'instantané et des verdicts | API de Cursus `/api/integrations/keystone/v1` (`X-Api-Key`, filtre d'adresses facultatif ; `server/src/integrations/keystone/keystone-routes.ts`, contrat `docs/keystone-openapi.json`) | Conforme (API de Cursus) |
| Matrix → Cursus : correction des libellés des référentiels par la DSI (demande M-19, lot 15) | Fonction `cursus.pub_editer(p_table, p_action, p_cle, p_valeurs, p_par, p_motif)` (`server/migrations-pg/0033_pub_editer.sql` : `SECURITY DEFINER`, `search_path` figé au schéma de Cursus puis `pg_temp`, `EXECUTE` retiré à `PUBLIC`) ; « corriger » seulement, formations, habilitations, destinations, organismes et modules d'e-learning, colonnes descriptives ; contrôles des formulaires et journal de Cursus (`matrix.editer`) | Conforme (fonction `pub_` de Cursus) ; droit d'exécution : lien « écriture » `matrix_app` → `cursus.pub_editer`, décidé dans Matrix |

## 4. Vues `pub_` de Cursus et leurs lecteurs (R3, M-18)

Créées par les migrations publiées de Cursus (`WITH (security_barrier)`, aucune colonne sensible), jamais rejouées ;
**reprises par Matrix** à la bascule (`partage/14-reprise-publications.sql -v outils=cursus` : propriétaire
`matrix_gestion`, définition et contrat inscrits au registre `matrix.publications`), qui les fait évoluer ensuite.
Droits de lecture : liens du registre `matrix.liens`, appliqués par Matrix. Répétition du 2 novembre 2026 (socle et
partage de Matrix à jour, PostgreSQL 16) : les six vues passent à `matrix_gestion`, les lecteurs gardent leur droit,
Cursus redémarre sans erreur, `droits.verifier()` ne signale aucune erreur.

| Vue (contrat) | Migration | Lecteurs | Conformité |
| --- | --- | --- | --- |
| `pub_salaries` (D01) | `0002_partage.sql` (commentaire de contrat enrichi par `0018_indicateurs.sql`) | `keystone_app`, `codex_app`, `vigie_app`, `matrix_app` | Conforme |
| `pub_titres` (D08) | `0002_partage.sql` | `vigie_app`, `keystone_app`, `matrix_app` | Conforme |
| `pub_titres_detenus` (D09, avenant du lot 8) | `0002_partage.sql`, `0011_pub_titres_valides.sql` | `vigie_app`, `keystone_app`, `matrix_app` | Conforme |
| `pub_parametres` (D19) | `0002_partage.sql` | `vigie_app`, `matrix_app` | Conforme |
| `pub_journal` (D18) | `0002_partage.sql` | `matrix_app` (`matrix.journal_unifie`) | Conforme |
| `pub_absences` (CU-1, demande de Crucible) | `0004_pub_absences.sql` | `crucible_app`, `matrix_app` | Conforme (droit à poser par Matrix, demande CU-1) |

Norma 2.4 (3 décembre 2026) : `cursus.pub_taches` (contrat commun `norma/contrats/taches-v1.md`), tâches et approbations
ouvertes de Cursus, lue par `matrix_app` pour `matrix.pub_taches` ; table `taches_publiees` (migration `0036_taches_publiees`),
requête de référence `server/src/publications.ts` ; vue et lien à appliquer par Matrix (`docs/demandes/matrix-taches.md`,
à valider). Aucun titre ne porte de donnée de santé ni la nature d'une absence.
Lecture de la réunion (Norma 2.4, tronc commun des menus) : `matrix.pub_taches` et `matrix.pub_taches_sources` par
`server/src/integrations/matrix/taches.ts` (`CURSUS_SUITE_TASKS` off | simulation | views ; filtre sur la personne Clavis
et ses suppléances) pour « Mes tâches », « Mes approbations » et les pastilles ; liens `cursus_app` demandés dans la même
note. Vue illisible : les tâches de Cursus restent (projection `taches_publiees`), bandeau « source indisponible ».

La copie qualifiée `infra/postgres-partage/20-cursus.sql` (et le `partage/20-cursus.sql` de Matrix) n'est plus jouée une
fois les vues reprises par Matrix (M-18) ; elle ne sert plus qu'au rejeu d'essai du socle. Toute évolution d'une vue se
demande à Matrix comme une publication. Les vues de
contrôle `*_v1` de Matrix (D06, D07) ne sont pas créées par Cursus. Le lot 12 ne crée aucune vue `pub_`.

Lot 14 (personnes sur site, demande de Vigie du 4 novembre 2026) : aucune vue `pub_` créée par Cursus. Deux publications
à définir par Matrix, à valider par le propriétaire : contrat D01 v2 de `pub_salaries` (catégorie, entreprise, e-mail,
et la proposition d'un matricule de site en fin) et `pub_presences_prevues` (lecteur `vigie_app`, déjà inscrit par Matrix)
— `docs/demandes/matrix-lot14-personnes-site.md`. Le formulaire public de pré-déclaration (`/api/declaration/<jeton>`)
n'est pas un échange entre outils : il reçoit les déclarations des entreprises extérieures et des agences d'intérim,
validées ensuite par le service RH.

## 5. Points à signaler à Matrix

- **Rôle `cursus_purge` (décision du propriétaire du 25/11/2026, M-24 de Matrix)** : le journal des actions de Cursus est en
  ajout seul (migration `0035_journal_ajout_seul`) ; seul ce rôle du socle de Matrix supprime ses lignes échues, par
  `cursus.purger_journal()`. Ce n'est pas un échange entre outils (même schéma, connexion de Cursus,
  `CURSUS_PURGE_DATABASE_URL`) : rôle et droits sont au socle (`docs/demandes/matrix-lot16-purge-journal.md`). La vue
  `pub_journal` publie encore les lignes fictives d'avant la purge de la démonstration et l'auteur d'une ligne d'un salarié
  anonymisé jusqu'à leur échéance : Matrix peut les écarter dans sa publication (lignes d'`id` antérieur à la ligne
  `purge.demo`, auteur d'un compte de salarié anonymisé), à lui proposer.
- **Lecture des tables de Cursus par `matrix_lecture`** : ce rôle lit toutes les tables du schéma `cursus`, hors des
  colonnes de `droits.colonnes_sensibles` (catalogue et contrôles d'administration de Matrix), et non par des vues `pub_`.
  C'est un accès d'administration du serveur, décidé par Matrix, plutôt qu'un échange entre outils ; il reste à
  inscrire comme tel dans le registre `matrix.liens`. Les fermetures de colonnes demandées par Cursus (lots 8, 11 et 12,
  `docs/demandes/matrix-*.sql`) restent nécessaires tant qu'il existe.
- **Copie de partage** : `infra/postgres-partage/20-cursus.sql` date de la migration 0011 et n'est plus mise à jour
  (M-18 : Matrix reprend les vues). Matrix pourra retirer son `partage/20-cursus.sql` une fois les vues de Cursus
  reprises (fichier 14).
- **Publications demandées en attente** (à redéfinir comme publications de l'écran de Matrix, M-18) :
  `cursus.pub_indicateurs_rh` (`docs/demandes/matrix-lot11-indicateurs.md`) et `cursus.pub_frais_projets`
  (`docs/demandes/keystone-lot11-frais.md`) ; `matrix.pub_entites` (`docs/demandes/matrix-lot11-entites.md`) est une
  vue de Matrix.

Entrée à porter dans le `REQUESTS.md` de Matrix une fois ce document validé (rien n'est écrit dans Matrix) :

> **[2026-11-02] Cursus → Matrix — M-17 et M-18 appliquées par Cursus, vues à reprendre et liens à inscrire.** Cursus
> applique R2 à R5 et M-18 (`docs/ARCHITECTURE.md`, `docs/demandes/LISEZ-MOI.md`, inventaire `docs/ECHANGES.md`) : aucune
> lecture de table ni écriture dans un autre schéma ; plus aucune vue `pub_` dans ses migrations après `0029`
> (garde-fou en test) ; lectures de `matrix.pub_sites` et `pub_organigramme` encore saisies à la main. À la bascule de
> Cursus : `partage/14-reprise-publications.sql -v outils=cursus` (répété le 2 novembre 2026 sans erreur), puis
> `20-cursus.sql` n'est plus joué. Liens à
> inscrire dans `matrix.liens` (lecture) : `cursus.pub_salaries` → keystone, codex, vigie, matrix ; `cursus.pub_titres`
> et `cursus.pub_titres_detenus` → vigie, keystone, matrix ; `cursus.pub_parametres` → vigie, matrix ;
> `cursus.pub_journal` → matrix ; `cursus.pub_absences` → crucible, matrix. Accès de `matrix_lecture` aux tables de
> `cursus` à inscrire comme accès d'administration.
