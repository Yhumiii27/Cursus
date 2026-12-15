// « Mes tâches » et « Mes approbations » (Norma 2.4, COQUE.md § 2 bis) : GET /api/taches rend toutes les tâches et
// approbations de la personne connectée — celles de Cursus (sa projection) et celles des autres outils
// (matrix.pub_taches selon CURSUS_SUITE_TASKS) —, le jour métier et les outils dont la publication est illisible
// (server/src/integrations/matrix/taches.ts). Lecture seule : aucune décision ici (phase 1), chaque ligne s'ouvre dans son
// outil. Session exigée ; en-tête d'espace exigé (exigerNavigationInterne, server/src/app.ts).
import express, { type Request, type Response, type Router } from 'express';
import { modeTachesSuite } from './config.ts';
import { identite } from './connexion.ts';
import { todayIso } from './dataset.ts';
import type { Db } from './db.ts';
import { toutesTaches } from './integrations/matrix/taches.ts';

export function routesTaches(db: Db): Router {
  const r = express.Router();
  r.get('/api/taches', async (req: Request, res: Response) => {
    const id = await identite(db, req);
    if (!id) return res.status(401).json({ error: 'Connexion requise' });
    const today = todayIso();
    const t = await toutesTaches(db, { mode: modeTachesSuite(), compte: id.compte, today });
    res.set('Cache-Control', 'no-store');
    res.json({ aujourdhui: today, lignes: t.lignes, indisponibles: t.indisponibles, simulees: t.simulees });
  });
  return r;
}
