// Confirmation de l'import d'un lot de paie dans Sage (administrateur RH et gestionnaire de paie, écran Temps) : la
// confirmation datée et signée tient lieu d'accusé et seule marque les feuilles du lot transmises. Lot de fichier : la
// personne atteste que l'import est fait et ses totaux contrôlés, avec la référence de l'import si Sage en donne une.
// Lot de simulation : rien n'est envoyé, les feuilles sont seulement marquées transmises.
import { useState } from 'react';
import { fmtIso } from '../../../shared/format.ts';
import { erreurReference, totauxTexte } from '../../../shared/rules/lots-paie.ts';
import { periodeLabel } from '../../../shared/rules/paie.ts';
import { CancelButton, Dialog, Field, Static, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Fine } from '../components/ui.tsx';
import { useData, useStore } from '../state/store.tsx';
import { t, tn } from '../i18n/langue.ts';

export function LotImportDialog({ id }: { id: number }) {
  const data = useData();
  const { run, closeDialog } = useStore();
  const lot = data.lotsPaie.find(l => l.id === id);
  const [atteste, setAtteste] = useState(false);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const v = useVerification();
  if (!lot) return null;

  const simulation = lot.mode === 'simulation';
  const erreurAtteste = !simulation && !atteste ? t('Confirm that the import is done in Sage and its totals checked.') : null;
  const erreurRef = erreurReference(reference);
  const salaries = new Set([...lot.feuilles.map(f => f.empId), ...(lot.absences ?? []).map(a => a.empId)]).size;

  const confirmer = async () => {
    if (busy || !v.verifier(erreurAtteste, erreurRef)) return;
    setBusy(true);
    const r = await run('paie.lotConfirmer', { id: lot.id, ...(reference.trim() ? { reference: reference.trim() } : {}) });
    setBusy(false);
    if (r.ok) closeDialog();
  };

  return (
    <Dialog title={simulation ? t('Mark the batch as passed (simulation)') : t('Confirm the import into Sage')} width={540} onSubmit={confirmer} actions={<>
      <CancelButton />
      <SubmitButton busy={busy}>{simulation ? t('Mark as passed#masc') : t('Confirm the import')}</SubmitButton>
    </>}>
      <Field label={t('Batch')}>
        <Static>
          {t('Batch no. ')}{lot.id} · {periodeLabel(lot.periode)} · {tn(lot.feuilles.length, 'timesheet', 'timesheets')}{lot.absences?.length ? `, ${tn(lot.absences.length, 'absence', 'absences')}` : ''} ({tn(salaries, 'employee#salarie', 'employees#salarie')}) · {tn(lot.resume.lignes, 'line', 'lines')}
        </Static>
      </Field>
      {lot.resume.lignes > 0 && (
        <Fine>
          {t('Totals of the file: ')}{totauxTexte(lot.resume) || t('no hours#aucune')}
          {lot.resume.absences && totauxTexte({ ...lot.resume, rubriques: lot.resume.absences.rubriques }) ? `${t(' · absences: ')}${totauxTexte({ ...lot.resume, rubriques: lot.resume.absences.rubriques })}` : ''}.
        </Fine>
      )}
      {lot.telechargeLe && <Fine>{t('File downloaded on ')}{fmtIso(lot.telechargeLe.slice(0, 10))}{t(' by ')}{lot.telechargePar}{lot.telechargements > 1 ? ` (${tn(lot.telechargements, 'download', 'downloads')})` : ''}.</Fine>}
      {simulation ? (
        <Fine muted={false}>{t('Simulation: nothing is sent to Sage Paie. The timesheets of the batch are only marked as passed and will no longer be offered.')}</Fine>
      ) : (
        <Field label={t('Import into Sage')} requis erreur={v.erreur(erreurAtteste)}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={atteste} onChange={e => setAtteste(e.target.checked)} style={{ accentColor: 'var(--color-accent)', marginTop: 'var(--space-1)', flex: 'none' }} />
            <span>{t('I have imported this file into Sage Paie and checked its totals.')}</span>
          </label>
        </Field>
      )}
      <Field label={t('Reference of the import in Sage (optional)')} htmlFor="lot-reference" erreur={reference.trim() ? erreurRef : v.erreur(erreurRef)}>
        <input className="input" id="lot-reference" maxLength={40} value={reference} placeholder={t('Number of the import batch, if Sage gives one')}
          onChange={e => setReference(e.target.value)} style={{ maxWidth: 320 }} />
      </Field>
      <Fine>
        {t('The confirmation is dated and bears your name; only it marks the timesheets of the batch as passed to payroll. After that, the batch can no longer be cancelled: to correct a timesheet, the HR administrator reopens it with a reason; approved again, only its gap goes in the next batch (corrective batch).')}
      </Fine>
    </Dialog>
  );
}
