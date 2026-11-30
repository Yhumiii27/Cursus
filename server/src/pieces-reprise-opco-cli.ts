// npm run pieces:reprise-opco [-- --appliquer] : reprise des pièces des dossiers OPCO gardées dans le dossier local avant
// l'ouverture de leur versement dans Codex (réponse du propriétaire à la question CU-037-Q1 du 30/11/2026 : catégorie
// `opco` sans personne, décision D-36 de Codex ; server/src/integrations/codex/pieces-codex.ts). Étape d'exploitation,
// jamais lancée sur des données réelles sans le propriétaire (docs/ARCHITECTURE.md, « Lot 16 »). Sans option : le compte
// seulement, rien n'est écrit. --appliquer : la reprise est notée ; le passage horaire des pièces les verse ensuite,
// 50 à la fois, avec les contrôles habituels. À lancer avec l'environnement de l'application.
// Code de sortie 0 : fait, aperçu ou rien à faire ; 1 : refus (option inconnue, stockage autre que Codex, base illisible).
// Image Docker : volume rendu au compte du service, droits root abandonnés (avant tout autre import).
import './conteneur.ts';
import { enProduction, verifierConfig } from './config.ts';
import { dbFile, openDb, urlPostgres } from './db.ts';
import { mettreAJourBase } from './demarrage.ts';
import { controlerPourOutil } from './migrations/cadre.ts';
import { stockagePieces } from './pieces.ts';
import { bilanRepriseOpcoTexte, repriseOpco } from './integrations/codex/pieces-codex.ts';

const USAGE = 'Usage : npm run pieces:reprise-opco [-- --appliquer]';

function arreter(message: string): never {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const inconnue = args.find(a => a !== '--appliquer');
if (inconnue) arreter(`Option inconnue : ${inconnue}\n${USAGE}`);
const appliquer = args.includes('--appliquer');

if (enProduction()) verifierConfig(process.env, { commande: 'npm run pieces:reprise-opco' });

let aMettreAJour = true;
try {
  if (!urlPostgres()) aMettreAJour = controlerPourOutil(dbFile());
} catch (err) {
  arreter(`Commande impossible : ${err instanceof Error ? err.message : err}`);
}
let db: Awaited<ReturnType<typeof openDb>>;
try {
  db = await openDb();
} catch (err) {
  arreter(`Commande impossible : ${err instanceof Error ? err.message : err}`);
}
try {
  if (aMettreAJour) await mettreAJourBase(db);
  if ((await stockagePieces(db)) !== 'ged') {
    console.error('Reprise refusée : le stockage des pièces n’est pas « Codex » (Paramètres → Pièces justificatives). Choisissez-le d’abord, puis relancez la commande.');
    process.exitCode = 1;
  } else {
    const b = await repriseOpco(db, { appliquer, auteur: 'Ligne de commande (npm run pieces:reprise-opco)' });
    console.log(bilanRepriseOpcoTexte(b, appliquer));
  }
} catch (err) {
  console.error(`Erreur : ${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
} finally {
  await db.fermer();
}
