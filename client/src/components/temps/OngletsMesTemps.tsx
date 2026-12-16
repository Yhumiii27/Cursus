// Mes temps et ses pointages (Norma 3.4, barre à un niveau ; décision du propriétaire du 16 décembre 2026) : Pointages quitte
// la barre latérale et devient un onglet de Mes temps. Les deux pages (pages/Temps.tsx, pages/Pointages.tsx) portent en tête
// la même rangée d'onglets (segments `.coque-seg` de la charte, `aria-current="page"`), montrée seulement quand l'espace
// ouvre les deux écrans (badgeage activé ; un collaborateur qui ne pointe pas n'a que sa feuille).
import { vuesDe } from '../../../../shared/constants.ts';
import { t } from '../../i18n/langue.ts';
import { useStore, type View } from '../../state/store.tsx';
import { pointe } from './pointage-etat.ts';

export function OngletsMesTemps({ actif }: { actif: 'temps' | 'pointages' }) {
  const { data, go } = useStore();
  if (!data?.settings.pointageActif) return null;
  const { role, profilRh, empId } = data.user;
  const vues = vuesDe(role, profilRh);
  if (!vues.includes('temps') || !vues.includes('pointages')) return null;
  if (role === 'collaborateur' && !pointe(data, empId)) return null;
  const collab = role === 'collaborateur';
  const onglets: [View, string][] = [['temps', collab ? t('My hours') : t('Timesheets')], ['pointages', collab ? t('My clock-ins') : t('Clock-ins')]];
  return (
    <nav className="coque-objtabs" aria-label={t('Working time pages')}>
      <div className="coque-seg is-wrap coque-objtabs-pages">
        {onglets.map(([v, label]) => (
          <a key={v} href={`/${v}`} className="coque-seg-opt" aria-current={v === actif ? 'page' : undefined}
            onClick={e => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(v); }}>{label}</a>
        ))}
      </div>
    </nav>
  );
}
