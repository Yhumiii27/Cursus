-- Cursus : migration 0036 du schéma PostgreSQL, tâches et approbations publiées pour toute la suite (Norma 2.4, contrat
-- norma/contrats/taches-v1.md ; décision du propriétaire du 27 novembre 2026, TA-1 à TA-16). Aucune vue pub_ créée ni
-- modifiée (décision M-18 de Matrix : `cursus.pub_taches` est définie et appliquée par Matrix d'après la requête de
-- référence de server/src/publications.ts, tests/m18-publications.test.ts), aucune colonne lue par une publication
-- changée, aucune migration publiée modifiée.
-- taches_publiees : projection réécrite par Cursus (server/src/taches-publiees.ts), une ligne par tâche et par compte
-- destinataire ; titres neutres (jamais la nature d'une absence, un motif, un montant ni une donnée de santé). Table hors
-- de l'instantané et sans révision (TABLES_SANS_REVISION) : ni déclencheur `revision`, ni `revision_lignes_*`. Formats
-- tenus par la base (Norma § 4) : domaines de la nature, de l'état, du résultat et de la priorité, actions du contrat,
-- identifiants Clavis en forme d'uuid, lien absolu, résultat réservé à une approbation faite, tâche sensible jamais
-- décidée à distance. Noms non qualifiés, aucun droit : le déclencheur droits_ddl du socle traite la table ajoutée.
--> statement-breakpoint
CREATE TABLE "taches_publiees" (
	"cle" text PRIMARY KEY,
	"tache_id" text NOT NULL,
	"compte_id" integer NOT NULL,
	"personne_id" text,
	"pour_le_compte_de" text,
	"nature" text NOT NULL,
	"type" text NOT NULL,
	"type_libelle" text NOT NULL,
	"type_libelle_en" text,
	"objet_ref" text,
	"titre" text NOT NULL,
	"etat" text NOT NULL,
	"resultat" text,
	"echeance" date,
	"priorite" text NOT NULL,
	"actions" json NOT NULL,
	"decision_a_distance" boolean DEFAULT false NOT NULL,
	"sensible" boolean DEFAULT false NOT NULL,
	"projet" text,
	"site" text,
	"filiale" text,
	"lien" text NOT NULL,
	"version" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	"maj_le" timestamp with time zone NOT NULL,
	CONSTRAINT "taches_publiees_cle_forme" CHECK ("cle" = "tache_id" || '|' || "compte_id"::text),
	CONSTRAINT "taches_publiees_tache_id_forme" CHECK ("tache_id" ~ '^[a-z0-9]+:[^|]+$'),
	CONSTRAINT "taches_publiees_nature_check" CHECK ("nature" IN ('tache', 'approbation')),
	CONSTRAINT "taches_publiees_type_forme" CHECK ("type" ~ '^[a-z][a-z0-9_]*$'),
	CONSTRAINT "taches_publiees_type_libelle_non_vide" CHECK (btrim("type_libelle") <> ''),
	CONSTRAINT "taches_publiees_titre_non_vide" CHECK (btrim("titre") <> ''),
	CONSTRAINT "taches_publiees_personne_uuid" CHECK ("personne_id" IS NULL OR "personne_id" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
	CONSTRAINT "taches_publiees_pour_uuid" CHECK ("pour_le_compte_de" IS NULL OR "pour_le_compte_de" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
	CONSTRAINT "taches_publiees_etat_check" CHECK ("etat" IN ('a_faire', 'en_cours', 'en_attente', 'faite', 'annulee')),
	CONSTRAINT "taches_publiees_resultat_check" CHECK ("resultat" IS NULL OR ("resultat" IN ('approuvee', 'refusee') AND "nature" = 'approbation' AND "etat" = 'faite')),
	CONSTRAINT "taches_publiees_priorite_check" CHECK ("priorite" IN ('normale', 'haute')),
	CONSTRAINT "taches_publiees_actions_check" CHECK (json_typeof("actions") = 'array'
		AND "actions"::jsonb <@ '["ouvrir", "commenter", "approuver", "refuser", "demarrer", "suspendre", "reprendre", "terminer"]'::jsonb),
	CONSTRAINT "taches_publiees_sensible_local" CHECK (NOT ("sensible" AND "decision_a_distance")),
	CONSTRAINT "taches_publiees_lien_absolu" CHECK ("lien" ~ '^https?://'),
	CONSTRAINT "taches_publiees_version_non_vide" CHECK (btrim("version") <> ''),
	CONSTRAINT "taches_publiees_maj_apres_creation" CHECK ("maj_le" >= "cree_le")
);
--> statement-breakpoint
CREATE INDEX "taches_publiees_personne" ON "taches_publiees" USING btree ("personne_id") WHERE "personne_id" IS NOT NULL;
--> statement-breakpoint
COMMENT ON TABLE "taches_publiees" IS 'Tâches et approbations de Cursus publiées pour la suite (contrat taches-v1, Norma 2.4), projection recalculée ; source de cursus.pub_taches (définie par Matrix). Titres neutres, aucune donnée de santé.';
