// Rubriques de paie (écran Temps, espace RH) : chaque code interne émis par Cursus et son code dans le plan de paie Sage,
// pré-rempli avec le code interne, « à confirmer ». L'administrateur RH et le gestionnaire de paie, qui n'a pas accès
// aux Paramètres, les saisissent et les confirment ici (RubriqueDialog, action paie.rubrique) ; le service RH et la
// lecture seule consultent. Tant qu'une rubrique utilisée n'est pas confirmée, seule la simulation transmet.
import { fmtIso } from '../../../shared/format.ts';
import { rubriquesPaie } from '../../../shared/rules/paie.ts';
import { useAgir } from '../state/actions.ts';
import { useRole } from '../state/derived.ts';
import { useData, useStore } from '../state/store.tsx';
import { SectionLabel, Tag, Two } from './ui.tsx';
import { t } from '../i18n/langue.ts';

/** Sources anglaises, traduites au rendu. */
const UNITE = { h: 'hours#unit', j: 'days#unit', nombre: 'number#unit', eur: 'euros' } as const;
const MONO = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 };

/** `aConfirmer` : codes internes utilisés par les feuilles et les absences en attente, pas encore confirmés (signalés). */
export function RubriquesPaie({ aConfirmer }: { aConfirmer: ReadonlySet<string> }) {
  const data = useData();
  const { paie } = useRole();
  const { run, openDialog } = useStore();
  const { occupe, agir } = useAgir();
  const table = rubriquesPaie(data.rubriquesPaie);
  return (
    <>
      <SectionLabel>{t('Payroll items')}</SectionLabel>
      <div className="scroll-x">
        <table className="table" style={{ fontSize: 13 }}>
          <thead><tr><th>Cursus</th><th>{t('Content')}</th><th>{t('Sage code')}</th><th>{t('State')}</th><th></th></tr></thead>
          <tbody>
            {table.map(r => (
              <tr key={r.code}>
                <td className="nowrap" style={MONO}>{r.code}</td>
                <td><Two main={r.label} sub={t(UNITE[r.unite])} /></td>
                <td className="nowrap" style={MONO}>{r.codeSage}</td>
                <td>
                  {!r.active ? <Tag cls="tag-outline">{t('Not exported#fem')}</Tag>
                    : r.confirmee ? <Two main={<Tag cls="tag-neutral">{t('Confirmed#masc')}</Tag>} sub={`${t('on #date')}${fmtIso(r.confirmeLe!)} · ${r.confirmePar}`} subNowrap />
                    : <Two main={<Tag cls={aConfirmer.has(r.code) ? 'tag-accent' : 'tag-outline'}>{t('To confirm')}</Tag>} sub={aConfirmer.has(r.code) ? t('used by the pending variables') : undefined} />}
                </td>
                <td className="right">
                  {paie && (
                    <div className="actions-end">
                      {r.active && !r.confirmee && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={occupe} title={`${t('Code ')}${r.codeSage}${t(' checked in the Sage payroll plan')}`}
                          onClick={agir(() => run('paie.rubrique', { code: r.code, confirmer: true }))}>{t('Confirm')}</button>
                      )}
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openDialog({ type: 'rubrique', code: r.code })}>{t('Edit')}</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
