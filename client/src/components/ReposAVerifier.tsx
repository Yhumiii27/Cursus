// Écran Temps, espace RH : feuilles soumises ou validées des dernières semaines qui portent une alerte de repos
// hebdomadaire ou dominical (shared/rules/repos-a-verifier.ts). Une feuille validée par son manager, une à une ou en
// groupe, y reste signalée au service RH ; rien n'est bloqué. Un clic ouvre la feuille. Masqué quand rien n'est à vérifier.
import { isoWeek, parse } from '../../../shared/dates.ts';
import { equipeLabel, fmtShort } from '../../../shared/format.ts';
import { TS_CLS, TS_LABEL } from '../../../shared/constants.ts';
import { reposAVerifier, SEMAINES_REPOS } from '../../../shared/rules/repos-a-verifier.ts';
import { useDomain } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { Ouvrir } from './Cliquable.tsx';
import { Fine, Panel, stop, Tag, Two } from './ui.tsx';
import { t, tn } from '../i18n/langue.ts';

export function ReposAVerifier() {
  const d = useDomain();
  const { setUi } = useStore();
  const lignes = reposAVerifier(d);
  if (!lignes.length) return null;
  return (
    <Panel title={t('Weekly rest to check')} aside={tn(lignes.length, 'timesheet', 'timesheets')}>
      <div className="scroll-x">
        <table className="table" style={{ fontSize: 13 }}>
          <thead><tr><th>{t('Employee')}</th><th>{t('Week')}</th><th>{t('Alert')}</th><th>{t('State')}</th><th></th></tr></thead>
          <tbody>
            {lignes.map(({ sh, e, alertes }) => {
              const open = () => setUi({ tsEmp: e.id, weekStart: sh.week });
              return (
                <tr key={sh.id} className="clickable" onClick={open}>
                  <td><Two main={<Ouvrir onOpen={open}>{e.nom}</Ouvrir>} sub={equipeLabel(e)} nowrap /></td>
                  <td className="nowrap">{t('W#week-short')}{isoWeek(sh.week)} · {fmtShort(parse(sh.week))}</td>
                  <td>{alertes.map(a => <div key={a}>{a}</div>)}</td>
                  <td><Tag cls={TS_CLS[sh.statut]}>{TS_LABEL[sh.statut]}</Tag></td>
                  <td className="right"><button type="button" className="btn btn-ghost btn-sm" onClick={stop(open)}>{t('Open')}</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Fine>
        {t('Timesheets submitted or approved over the last ')}{SEMAINES_REPOS}{t(' weeks: seven days worked (art. L3132-1 and L3132-2), or hours on Sunday without a derogation set for the team (art. L3132-3; Settings → Weekly rest). Reported without blocking, they stay here after their approval.')}
      </Fine>
    </Panel>
  );
}
