// Liste imprimable des postes à risques particuliers pour la santé ou la sécurité (art. L4154-2, t061) : établie par
// l'employeur après avis du médecin du travail et du CSE, tenue à la disposition de l'inspection du travail. Écran
// Référentiels, onglet Postes ; règles : shared/rules/formation-renforcee.ts. Aucun nom de salarié : des postes, leurs
// exigences et le nombre de titulaires en CDD, intérim ou alternance.
import type { Domain } from '../../shared/domain.ts';
import { titulaires } from '../../shared/rules/exigences.ts';
import { contratRenforcee, formationRenforcee, postesARisques } from '../../shared/rules/formation-renforcee.ts';
import { printDocument } from './print.ts';
import { t, tn } from './i18n/langue.ts';

/** Imprime la liste ; faux si rien n'a pu s'ouvrir. */
export function imprimerPostesARisques(d: Domain): boolean {
  const postes = postesARisques(d.ds.referentiels.postes), f = formationRenforcee(d.ds);
  const noms = (ids: string[], nom: (id: string) => string | undefined) => ids.map(id => nom(id) ?? id).join(', ') || '—';
  return printDocument(t('List of jobs at particular risk'), `${t('Article L4154-2 of the labour code · ')}${tn(postes.length, 'job', 'jobs')}`, [
    {
      title: t('Jobs'),
      ...(postes.length ? {
        table: {
          head: [t('Job'), t('Enhanced individual follow-up'), t('Exposed to particular risks'), t('Training courses required'), t('Authorisations required'), t('Holders on fixed-term contract, temporary work or work-study')],
          rows: postes.map(p => [
            p.nom, p.sir ? t('Yes') : t('No'), p.expose ? t('Yes') : t('No'),
            noms(p.formations, id => d.fm(id)?.nom), noms(p.habilitations, id => d.hm(id)?.nom),
            String(titulaires(d.ds, p.id).filter(e => contratRenforcee(e.typeContrat)).length),
          ]),
        },
      } : { text: t('No job is on the list (Reference data → Jobs, box “List of jobs at particular risk”).') }),
    },
    {
      title: t('Enhanced safety training'),
      text: f
        ? `${f.nom} (${f.court})${t(': required of employees on fixed-term contracts, temporary workers and work-study students assigned to one of these jobs, followed since their entry (art. L4154-2 and L4154-3).')}`
        : t('Enhanced training not designated (Settings → Jobs at particular risk).'),
    },
    {
      title: t('Drawing up of the list'),
      text: t('List drawn up by the employer after the opinion of the occupational physician and of the social and economic committee, kept at the disposal of the labour inspectorate (art. L4154-2). Opinion of the occupational physician of: ............ · Opinion of the CSE of: ............'),
    },
  ]);
}
