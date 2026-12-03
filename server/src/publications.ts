// Requêtes de référence des publications demandées à Matrix (décision M-18 : Matrix définit et applique les vues pub_ ;
// aucune migration de Cursus n'en crée, tests/m18-publications.test.ts). Chacune est exécutée par son test de contrat
// (tests/taches-publiees.test.ts) : une colonne qu'elle lit ne change qu'après évolution de la publication par Matrix.

/** Colonnes de `cursus.pub_taches` v1, dans l'ordre du contrat (norma/contrats/taches-v1.md § 2). */
export const COLONNES_PUB_TACHES = [
  'outil', 'tache_id', 'nature', 'type', 'type_libelle', 'type_libelle_en', 'objet_ref', 'titre', 'personne_id', 'pour_le_compte_de', 'etat',
  'resultat', 'echeance', 'priorite', 'actions', 'decision_a_distance', 'sensible', 'projet', 'site', 'filiale', 'lien', 'version', 'cree_le', 'maj_le',
] as const;

/**
 * `cursus.pub_taches` — contrat taches-v1 (Norma 2.4) : tâches et approbations ouvertes de Cursus et celles fermées depuis
 * moins de 30 jours, une ligne par destinataire, lues dans la projection `taches_publiees` (server/src/taches-publiees.ts).
 * Seuls les destinataires connus de Clavis sont publiés (`personne_id` = `comptes.oid`, posé à leur connexion par Clavis).
 * Titres neutres ; aucune décision depuis un autre outil en phase 1 (`decision_a_distance` faux). `schema` : `cursus` sur le
 * serveur commun (schéma de la base d'essai dans les tests).
 */
export const pubTaches = (schema = 'cursus') => `SELECT 'cursus'::text                                         AS outil,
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
FROM "${schema}".taches_publiees t
WHERE t.personne_id IS NOT NULL`;
