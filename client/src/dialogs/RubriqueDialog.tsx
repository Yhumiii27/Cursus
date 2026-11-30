// Correspondance d'une rubrique de paie avec le plan de paie Sage (administrateur RH et gestionnaire de paie, depuis
// l'écran Temps) : code Sage, rubrique exportée ou non, code vérifié dans le plan de paie. Tant qu'une rubrique utilisée
// n'a pas de code confirmé, seule la simulation transmet (server/src/actions/temps.ts).
import { useState } from 'react';
import { fmtIso } from '../../../shared/format.ts';
import { confirmationEnvoyee, erreurCodeSage, rubriquesPaie, verifieApresSaisie } from '../../../shared/rules/paie.ts';
import { CancelButton, Dialog, Field, Static, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Fine } from '../components/ui.tsx';
import { useData, useStore } from '../state/store.tsx';
import { t } from '../i18n/langue.ts';

/** Sources anglaises, traduites au rendu. */
const UNITE: Record<string, string> = { h: 'hours#unit', j: 'days#unit', nombre: 'number#unit', eur: 'euros' };

export function RubriqueDialog({ code }: { code: string }) {
  const data = useData();
  const { run, closeDialog } = useStore();
  const r = rubriquesPaie(data.rubriquesPaie).find(x => x.code === code);
  const [codeSage, setCodeSage] = useState(r?.codeSage ?? code);
  const [active, setActive] = useState(r?.active ?? true);
  const [confirme, setConfirme] = useState(!!r?.confirmee);
  const [busy, setBusy] = useState(false);
  const v = useVerification();
  if (!r) return null;

  // Une saisie incorrecte est signalée dès la saisie ; un champ vidé, après la première tentative.
  const erreur = erreurCodeSage(codeSage);
  const change = codeSage.trim() !== r.codeSage;

  const enregistrer = async () => {
    if (busy || !v.verifier(erreur)) return;
    const confirmer = confirmationEnvoyee(r, codeSage, confirme);
    setBusy(true);
    const res = await run('paie.rubrique', { code, codeSage: codeSage.trim(), active, ...(confirmer === undefined ? {} : { confirmer }) });
    setBusy(false);
    if (res.ok) closeDialog();
  };

  return (
    <Dialog title={t('Payroll item')} width={520} onSubmit={enregistrer} actions={<>
      <CancelButton />
      <SubmitButton busy={busy}>{t('Save')}</SubmitButton>
    </>}>
      <Field label={t('Cursus item')}><Static>{r.code} · {r.label} ({t(UNITE[r.unite])})</Static></Field>
      <Field label={t('Code in the Sage payroll plan')} htmlFor="rb-code" requis erreur={codeSage.trim() ? erreur : v.erreur(erreur)}>
        <input className="input" id="rb-code" autoFocus maxLength={20} value={codeSage} onChange={ev => {
          // Un code modifié est à vérifier de nouveau : la case se décoche (rétablie si l'on revient au code enregistré).
          setCodeSage(ev.target.value);
          setConfirme(verifieApresSaisie(r, ev.target.value));
        }} style={{ maxWidth: 240 }} />
      </Field>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', fontSize: 14, cursor: 'pointer' }}>
        <input type="checkbox" checked={active} onChange={ev => setActive(ev.target.checked)} style={{ accentColor: 'var(--color-accent)', marginTop: 'var(--space-1)', flex: 'none' }} />
        <span>
          {t('Export this item')}
          <span className="text-muted sub" style={{ display: 'block' }}>{t('Unticked, it no longer goes to Sage (normal hours of monthly paid employees, for example).')}</span>
        </span>
      </label>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', fontSize: 14, cursor: 'pointer' }}>
        <input type="checkbox" checked={confirme} onChange={ev => setConfirme(ev.target.checked)} style={{ accentColor: 'var(--color-accent)', marginTop: 'var(--space-1)', flex: 'none' }} />
        <span>
          {t('Code checked in the Sage payroll plan')}
          <span className="text-muted sub" style={{ display: 'block' }}>
            {r.confirmee && !change ? `${t('Confirmed on #masc')}${fmtIso(r.confirmeLe!)}${t(' by ')}${r.confirmePar}.` : t('The confirmation is dated and bears your name.')}
          </span>
        </span>
      </label>
      <Fine>{t('As long as an item exported and used by the timesheets to pass has no confirmed code, only the simulation is possible. A code changed without being checked goes back to “to confirm”. Each change is traced in the journal.')}</Fine>
    </Dialog>
  );
}
