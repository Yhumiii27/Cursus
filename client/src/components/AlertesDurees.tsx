// Écran Temps, espace RH : durées du travail sur plusieurs semaines (shared/rules/durees.ts), calculées sur les feuilles
// validées : moyenne sur 12 semaines au-delà du maximum, temps partiel à requalifier (12 semaines sur 15 à 2 h au moins
// au-delà du contrat), contingent annuel d'heures supplémentaires au seuil d'alerte ou dépassé. Alertes seulement, rien
// n'est bloqué. Un clic ouvre la feuille de la semaine en cours du salarié. Masqué quand rien n'est à signaler.
import { mondayOf } from '../../../shared/dates.ts';
import { equipeLabel } from '../../../shared/format.ts';
import { alertesDurees, type TypeAlerteDuree } from '../../../shared/rules/durees.ts';
import { useDomain } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { Ouvrir } from './Cliquable.tsx';
import { Fine, Panel, stop, Tag, Two } from './ui.tsx';
import { t, tn } from '../i18n/langue.ts';

/** Sources anglaises, traduites au rendu. */
const TYPE: Record<TypeAlerteDuree, string> = { moyenne: '12-week average', requalification: 'Part time', contingent: 'Quota#contingent' };

export function AlertesDurees() {
  const d = useDomain();
  const { setUi } = useStore();
  const lignes = alertesDurees(d);
  if (!lignes.length) return null;
  const salaries = new Set(lignes.map(l => l.e.id)).size;
  return (
    <Panel title={t('Working time to watch')} aside={tn(salaries, 'employee#salarie', 'employees#salarie')}>
      <div className="scroll-x">
        <table className="table" style={{ fontSize: 13 }}>
          <thead><tr><th>{t('Employee')}</th><th>{t('Alert')}</th><th>{t('Detail')}</th><th></th></tr></thead>
          <tbody>
            {lignes.map(({ e, type, texte }) => {
              const open = () => setUi({ tsEmp: e.id, weekStart: mondayOf(d.ti) });
              return (
                <tr key={`${e.id}-${type}`} className="clickable" onClick={open}>
                  <td><Two main={<Ouvrir onOpen={open}>{e.nom}</Ouvrir>} sub={equipeLabel(e)} nowrap /></td>
                  <td className="nowrap"><Tag cls="tag-accent">{t(TYPE[type])}</Tag></td>
                  <td>{texte}</td>
                  <td className="right"><button type="button" className="btn btn-ghost btn-sm" onClick={stop(open)}>{t('Open')}</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Fine>
        {t('Calculated on the approved timesheets; a week without an approved timesheet or of complete absence is skipped. Average of 44 h at most over 12 weeks (art. L3121-22; 46 h with an agreement, art. L3121-23), requalification of a part time (art. L3123-13), annual quota of overtime and mandatory rest compensation beyond it (Settings → Hours count). Reported without blocking.')}
      </Fine>
    </Panel>
  );
}
