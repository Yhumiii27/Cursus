# Note à Matrix — Norma 2.4 : publication `cursus.pub_taches` et lien de lecture pour `matrix.pub_taches`

**Statut : proposition à valider par le propriétaire** (3 décembre 2026). Rien n'est écrit dans le dépôt de Matrix depuis
Cursus ; une fois validée, la note se porte dans le `REQUESTS.md` de Matrix.

## Besoin

Décision du propriétaire du 27 novembre 2026 (TA-1 à TA-16, contrat commun `norma/contrats/taches-v1.md`) : chaque outil
publie ses tâches et approbations ouvertes dans `<outil>.pub_taches`, que Matrix réunit dans `matrix.pub_taches`
(`infra/postgres/partage/97-matrix-taches.sql`, Matrix#119). Cursus fournit la table source et la requête de référence ;
la vue est définie et appliquée par Matrix (décision M-18 : aucune migration de Cursus ne crée de vue `pub_`).

## Ce que Cursus fournit

- Table `cursus.taches_publiees` (migration `0036_taches_publiees`) : projection recalculée par Cursus (dans la transaction
  des actions qui ouvrent, ferment ou réaffectent une tâche, et tous les quarts d'heure), une ligne par tâche et par compte
  destinataire ; formats du contrat tenus en CHECK. Aucune donnée de santé ; titres neutres (le nom d'une personne de
  l'annuaire interne, jamais la nature d'une absence, un motif, un montant ni une note) ; les demandes d'absence, absences
  signalées, notes de frais médicaux et documents déclarés sont `sensible`.
- Requête de référence (`server/src/publications.ts`, `pubTaches`), colonnes du contrat v1 dans l'ordre, testée sur
  PostgreSQL 16 par `tests/taches-publiees.test.ts` :

```sql
SELECT 'cursus'::text                                         AS outil,
       t.tache_id                                             AS tache_id,
       t.nature                                               AS nature,
       t.type                                                 AS type,
       t.type_libelle                                         AS type_libelle,
       t.type_libelle_en                                      AS type_libelle_en,
       t.objet_ref                                            AS objet_ref,
       t.titre                                                AS titre,
       t.personne_id::uuid                                    AS personne_id,
       t.pour_le_compte_de::uuid                              AS pour_le_compte_de,
       t.etat                                                 AS etat,
       t.resultat                                             AS resultat,
       t.echeance                                             AS echeance,
       t.priorite                                             AS priorite,
       ARRAY(SELECT json_array_elements_text(t.actions))      AS actions,
       t.decision_a_distance                                  AS decision_a_distance,
       t.sensible                                             AS sensible,
       t.projet                                               AS projet,
       t.site                                                 AS site,
       t.filiale                                              AS filiale,
       t.lien                                                 AS lien,
       t.version                                              AS version,
       t.cree_le                                              AS cree_le,
       t.maj_le                                               AS maj_le
FROM cursus.taches_publiees t
WHERE t.personne_id IS NOT NULL
```

Types : `personne_id` et `pour_le_compte_de` en `uuid` (identifiant Clavis du compte, `comptes.oid`), `echeance` en `date`,
`actions` en `text[]`, `cree_le` et `maj_le` en `timestamptz`. Seuls les comptes connectés par Clavis sont publiés.

## Demandé à Matrix

1. Publication `cursus.pub_taches` d'après la requête ci-dessus (écran « Publications », `WITH (security_barrier)`), contrat
   `taches-v1` ; la colonne `taches_publiees.titre` n'est pas sensible.
2. Lien du registre `matrix.liens` : lecteur `matrix_app`, objet `cursus.pub_taches`, nature `lecture`, raison « réunion
   des tâches de la suite dans `matrix.pub_taches` (Norma 2.4, TA-1) ».
3. Ensuite, chaque outil lit `matrix.pub_taches` par son propre lien (déjà prévu par Matrix#119). Les écrans « Mes tâches »
   et « Mes approbations » de Cursus lisent la réunion (`server/src/integrations/matrix/taches.ts`, `CURSUS_SUITE_TASKS=views`) :
   liens `cursus_app` → `matrix.pub_taches` et `cursus_app` → `matrix.pub_taches_sources`, nature `lecture`, raison « Mes
   tâches, Mes approbations et pastilles du tronc commun des menus (Norma 2.4, COQUE.md § 2 bis) ». Sans eux, Cursus montre
   ses seules tâches et le bandeau « source indisponible ».

## Entrée prête à porter dans le `REQUESTS.md` de Matrix

> **[2026-12-03] Cursus → Matrix — publication `cursus.pub_taches` (contrat taches-v1, Norma 2.4) et lien de lecture
> `matrix_app`.** Table source `cursus.taches_publiees` (migration `0036_taches_publiees` de Cursus), requête de référence
> `server/src/publications.ts` (`pubTaches`, colonnes du contrat v1 dans l'ordre, testée sur PostgreSQL 16). À définir et
> appliquer dans l'écran « Publications » ; lien `matrix_app` → `cursus.pub_taches`, nature `lecture`, pour la réunion
> `matrix.pub_taches`. Aucune colonne sensible ; titres neutres, aucune donnée de santé.
> Liens de lecture `cursus_app` → `matrix.pub_taches` et `matrix.pub_taches_sources` (« Mes tâches », « Mes approbations »
> et pastilles du tronc commun de Cursus, `CURSUS_SUITE_TASKS=views`).
