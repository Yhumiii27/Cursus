// Écran Formations, Passeport de prévention (lot 7, t066 ; shared/rules/passeport-prevention.ts) : lignes exportées puis
// déclarées sur la plateforme, notées « déclarées » tel jour. Elles ne sont plus proposées à l'export ; une marque posée
// par erreur se retire ligne par ligne. Le jour se contrôle comme sur le serveur (ni à venir, ni avant la formation).
// Les lignes se choisissent une à une : seules celles du dernier export fait depuis l'écran (`exportees`, clés renvoyées
// par le serveur) sont cochées d'office. Une ligne saisie depuis l'export, ou refusée par la plateforme, reste ainsi à
// déclarer ; sans export connu (écran rechargé), rien n'est coché.
import { useState } from 'react';
import { fmtIso } from '../../../shared/format.ts';
import { erreurDateDeclaration, lignesPasseport, MENTION_PASSEPORT, plageLigne } from '../../../shared/rules/passeport-prevention.ts';
import { Bloquant, CancelButton, Dialog, Field, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Btn, Fine, Tag } from '../components/ui.tsx';
import { useDomain } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { t, tn } from '../i18n/langue.ts';

export function PasseportDeclarerDialog({ du, au, exportees }: { du: string; au: string; exportees: string[] | null }) {
  const d = useDomain();
  const { run, closeDialog } = useStore();
  // Lignes encore à déclarer de la période, figées à l'ouverture (une autre personne a pu en marquer entre-temps).
  const [lignes] = useState(() => lignesPasseport(d, { du, au }));
  const exporte = exportees ? new Set(exportees) : null;
  const [choisies, setChoisies] = useState<string[]>(() => (exporte ? lignes.filter(l => exporte.has(l.cle)).map(l => l.cle) : []));
  const [le, setLe] = useState(d.ti);
  const [busy, setBusy] = useState(false);
  const v = useVerification();
  const retenues = lignes.filter(l => choisies.includes(l.cle));
  const derniere = retenues.reduce((m, l) => (l.au > m ? l.au : m), '');
  const erreur = erreurDateDeclaration(le, d.ti) ?? (le && derniere && le < derniere ? `${t('A training course ends on ')}${fmtIso(derniere)}${t(': the declaration cannot precede it.')}` : null);
  const erreurChoix = retenues.length ? null : t('Tick the lines accepted by the platform.');
  const salaries = new Set(retenues.map(l => l.empId)).size;
  const horsExport = exporte ? lignes.filter(l => !exporte.has(l.cle)).length : 0;
  const cocher = (cle: string, oui: boolean) => setChoisies(c => (oui ? [...c, cle] : c.filter(x => x !== cle)));

  const envoyer = async () => {
    if (busy || !v.verifier(erreur, erreurChoix)) return;
    setBusy(true);
    const r = await run('passeport.declarer', { cles: retenues.map(l => l.cle), le });
    setBusy(false);
    if (r.ok) closeDialog();
  };

  return (
    <Dialog title={t('Lines declared to the Prevention passport')} width={640} onSubmit={envoyer}
      actions={!lignes.length ? <CancelButton label={t('Close')} /> : <>
        <CancelButton />
        <SubmitButton busy={busy}>{t('Mark as declared')}</SubmitButton>
      </>}>
      {!lignes.length ? <Bloquant>{t('No line is left to declare from #du')}{fmtIso(du)}{t(' to #date')}{fmtIso(au)}{t(': they have been marked in the meantime.')}</Bloquant> : <>
        <p style={{ margin: 0 }}>
          {tn(retenues.length, 'line ticked', 'lines ticked')} ({tn(salaries, 'employee#salarie', 'employees#salarie')}){t(' out of ')}{tn(lignes.length, 'line to declare', 'lines to declare')}{t(' from #du-space')}{fmtIso(du)}{t(' to #date')}{fmtIso(au)}{t(': the ticked lines will no longer be offered for export.')}
        </p>
        {exporte
          ? horsExport > 0 && <Fine>{tn(horsExport, 'line missing', 'lines missing')}{t(' from the last export (entered since, or temporary worker): ')}{horsExport > 1 ? t('not ticked#fem-plural') : t('not ticked#fem')}{t(', to export first.')}</Fine>
          : <Fine>{t('No export since the screen was opened: tick only the lines of the file accepted by the platform.')}</Fine>}
        <Field label={t('Lines declared')} requis erreur={v.erreur(erreurChoix)}>
          <div role="group" aria-label={t('Lines declared')} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', maxHeight: 260, overflowY: 'auto' }}>
            {lignes.map(l => {
              const nom = d.emp(l.empId)?.nom ?? '—';
              return (
                <label key={l.cle} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 14, cursor: 'pointer' }}>
                  <input type="checkbox" checked={choisies.includes(l.cle)} onChange={ev => cocher(l.cle, ev.target.checked)} style={{ accentColor: 'var(--color-accent)' }} />
                  <span>{nom} — {l.intitule} ({plageLigne(l)})</span>
                  {exporte && !exporte.has(l.cle) && <Tag cls="tag-outline">{t('Missing from the export')}</Tag>}
                </label>
              );
            })}
          </div>
        </Field>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Btn small onClick={() => setChoisies(lignes.map(l => l.cle))}>{t('Tick all')}</Btn>
          <Btn small onClick={() => setChoisies([])}>{t('Untick all')}</Btn>
        </div>
        <Field label={t('Declared on the platform on')} htmlFor="passeport-le" requis erreur={le ? erreur : v.erreur(erreur)}>
          <input className="input" id="passeport-le" type="date" value={le} max={d.ti} onChange={e => setLe(e.target.value)} style={{ maxWidth: 200 }} />
        </Field>
        <Fine>
          {t('To mark once the import is accepted by the platform. ')}{MENTION_PASSEPORT}{t(': check the file before sending. A mark set by mistake is removed line by line (“Already declared” in the Training screen).')}
        </Fine>
      </>}
    </Dialog>
  );
}
