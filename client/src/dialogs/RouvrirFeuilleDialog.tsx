// Réouverture d'une feuille de temps validée (t131, administrateur RH, écran Temps) : motif obligatoire (500 caractères
// au plus), feuille corrigée par son valideur (« soumise ») ou renvoyée au salarié (« à corriger », motif en
// commentaire). Suites annoncées avant d'envoyer : écart dans le prochain lot de paie (lot correctif) pour une feuille
// déjà transmise, Keystone mis à jour à la revalidation. Refus du serveur repris sans bouton : feuille d'un lot de paie
// à confirmer (annuler d'abord le lot), intérimaire dont le relevé est parti à l'agence.
import { useState } from 'react';
import { isoWeek } from '../../../shared/dates.ts';
import { key } from '../../../shared/format.ts';
import { periodeLabel } from '../../../shared/rules/paie.ts';
import { erreurMotifReouverture, MOTIF_REOUVERTURE_MAX } from '../../../shared/rules/regularisation.ts';
import { employeDeLaFeuille } from '../../../shared/rules/temps.ts';
import type { ISODate } from '../../../shared/types.ts';
import { CancelButton, Dialog, Field, Static, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Fine, NoteAccent } from '../components/ui.tsx';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { t } from '../i18n/langue.ts';

/** Sources anglaises, traduites au rendu. */
const SUITES = {
  corriger: { label: 'Correct it myself', aide: 'The timesheet goes back to “submitted”: its approver corrects it then approves it again.' },
  renvoyer: { label: 'Send back to the employee', aide: 'The timesheet goes back to “to correct”: the employee is notified; the reason is shown as a comment to the employee and their approver.' },
} as const;

export function RouvrirFeuilleDialog({ empId, week }: { empId: number; week: ISODate }) {
  const d = useDomain();
  const { admin } = useRole();
  const { run, closeDialog } = useStore();
  const [motif, setMotif] = useState('');
  const [suite, setSuite] = useState<keyof typeof SUITES>('corriger');
  const [busy, setBusy] = useState(false);
  const v = useVerification();
  const emp = d.emp(empId);
  const sh = d.ds.feuilles.find(f => f.empId === empId && f.week === week);
  if (!emp || !sh || !admin) return null;

  const lot = sh.lotId && !sh.sage ? d.ds.lotsPaie.find(l => l.id === sh.lotId && l.statut === 'genere') : undefined;
  const interim = d.contratOf(employeDeLaFeuille(emp, sh)).interim;
  const releve = interim && d.ds.releves.some(r => key(r.agence) === key(emp.agence) && r.semaine === week);
  const refus = lot
    ? `${t('Timesheet included in payroll batch no. ')}${lot.id} (${periodeLabel(lot.periode)})${t(', import to confirm: first cancel this batch (“Transmission to Sage Paie”), which frees it, then reopen it.')}`
    : releve ? `${t('Hours statement of week ')}${isoWeek(week)}${t(' already sent to the agency ')}${emp.agence}${t(': the timesheet is not reopened, the correction is settled with the agency.')}` : null;
  const transmise = sh.sage || !!sh.reouverture?.rubriques;
  const erreur = erreurMotifReouverture(motif);

  const confirm = async () => {
    if (busy || refus || !v.verifier(erreur)) return;
    setBusy(true);
    const r = await run('temps.rouvrir', { empId, week, motif: motif.trim(), renvoyer: suite === 'renvoyer' });
    setBusy(false);
    if (r.ok) closeDialog();
  };

  return (
    <Dialog title={`${t('Reopen the timesheet')}${t(' — week ')}${isoWeek(week)}`} width={560} onSubmit={confirm} actions={<>
      <CancelButton label={refus ? t('Close') : t('Cancel')} />
      {!refus && <SubmitButton busy={busy}>{t('Reopen the timesheet')}</SubmitButton>}
    </>}>
      <div className="grid-2">
        <Field label={t('Employee')}><Static>{emp.nom}</Static></Field>
        <Field label={t('Timesheet#feuille')}><Static>{t('Approved#fem')}{sh.sage ? t(' · passed to Sage Paie') : ''}</Static></Field>
      </div>
      {refus ? <NoteAccent>{refus}</NoteAccent> : <>
        <Field label={t('Reason for the reopening')} htmlFor="ro-motif" requis erreur={v.erreur(erreur)}>
          <textarea className="input mid" id="ro-motif" rows={3} autoFocus maxLength={MOTIF_REOUVERTURE_MAX} placeholder={t('Hours charged to the wrong project, forgotten day, entry error…')}
            value={motif} onChange={e => setMotif(e.target.value)} style={{ resize: 'vertical' }} />
          <span className="text-muted sub">{motif.trim().length} / {MOTIF_REOUVERTURE_MAX}{t(' characters · kept on the timesheet; the journal traces the reopening, without its text')}</span>
        </Field>
        <Field label={t('Correction')}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {(Object.keys(SUITES) as (keyof typeof SUITES)[]).map(k => (
              <label key={k} className="boxed" style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', cursor: 'pointer' }}>
                <input type="radio" name="ro-suite" value={k} checked={suite === k} onChange={() => setSuite(k)}
                  style={{ accentColor: 'var(--color-accent)', marginTop: 'var(--space-1)', flex: 'none' }} />
                <span>
                  <span style={{ fontSize: 14 }}>{t(SUITES[k].label)}</span>
                  <span className="text-muted sub" style={{ display: 'block' }}>{t(SUITES[k].aide)}</span>
                </span>
              </label>
            ))}
          </div>
        </Field>
        <Fine muted={false}>
          {transmise
            ? t('Timesheet already passed to payroll: the items gone are kept. On approval again, only the gap will go in the next payroll batch (corrective batch), as back-pay if its period is closed.')
            : t('Timesheet not yet passed to payroll: approved again, it will go in the next batch like the others.')}
        </Fine>
        {sh.keystone && <Fine>{t('Keystone will receive the corrected hours on approval again; a removed project will be reset to 0 there.')}</Fine>}
        <Fine>{t('Time off in lieu and rest compensation are recalculated on approval again; the frozen arrangement and overtime mode stay those of the week.')}</Fine>
      </>}
    </Dialog>
  );
}
