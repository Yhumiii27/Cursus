// Clôture du forfait annuel en heures (lot 12, chantier C1, `forfaitHeures.cloturer`, administrateur RH) : une ligne par
// plage terminée sans ligne confirmée (fin de la période de référence, sortie, avenant qui fait quitter le forfait), cochée
// d'office quand rien ne la bloque. Pour chacune : cible au prorata, absences déduites (total, sans nature), cible nette,
// réalisé, heures dues par rubrique (HFA25 et HFA50, ou HCA10 et HCA25 pour un temps partiel annualisé) ou heures non
// réalisées (information, jamais retenues), alertes et blocages (shared/rules/forfait-heures.ts). Une ligne bloquée ne se
// coche pas (le serveur refuserait toute la clôture) ; la sienne propre est clôturée par un autre administrateur RH. Le
// serveur recalcule chaque ligne : l'écran n'est qu'un aperçu.
import { useMemo, useState } from 'react';
import { equipeLabel, fH } from '../../../shared/format.ts';
import { plagesAClore, type PlageAClore } from '../../../shared/rules/forfait-heures.ts';
import { Bloquant, CancelButton, Dialog, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Empty, Fine, NoteAccent, Tag } from '../components/ui.tsx';
import { heuresDuesTexte, periodeTexte, plageTexte } from '../components/temps/forfait-heures-vue.ts';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { t, tn } from '../i18n/langue.ts';

const cle = (p: PlageAClore) => `${p.e.id}|${p.calc.debut}`;

/** Chiffre de la ligne : libellé atténué au-dessus de la valeur. */
function Chiffre({ label, children }: { label: string; children: string }) {
  return (
    <div style={{ minWidth: 104 }}>
      <div className="text-muted sub">{label}</div>
      <div className="tnum" style={{ fontSize: 14 }}>{children}</div>
    </div>
  );
}

/** `periode` : début de la période de référence dont on clôture les plages ; null : toutes les plages à clôturer. */
export function ClotureForfaitHeuresDialog({ periode }: { periode: string | null }) {
  const d = useDomain();
  const { run, closeDialog } = useStore();
  const { soi } = useRole();
  const plages = useMemo(() => plagesAClore(d).filter(p => !periode || p.reference.debut === periode), [d, periode]);
  const clotuables = plages.filter(p => !p.calc.blocages.length && p.e.id !== soi);
  // Cases décochées ; une ligne apparue depuis l'ouverture (données relues) est cochée d'office.
  const [decochees, setDecochees] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const v = useVerification();
  const cochees = clotuables.filter(p => !decochees.has(cle(p)));
  const basculer = (p: PlageAClore) => setDecochees(s => { const n = new Set(s); if (n.has(cle(p))) n.delete(cle(p)); else n.add(cle(p)); return n; });
  const rien = !cochees.length ? t('Tick at least one line to close.') : null;
  const titre = `${t('Closing of the annual fixed hours')}${periode && plages[0] ? ` · ${periodeTexte(plages[0].reference)}` : ''}`;

  const confirm = async () => {
    if (busy || !v.verifier(rien)) return;
    setBusy(true);
    const r = await run('forfaitHeures.cloturer', { lignes: cochees.map(p => ({ empId: p.e.id, debut: p.calc.debut })) });
    setBusy(false);
    if (r.ok) closeDialog();
  };

  if (!plages.length) {
    return (
      <Dialog title={titre} actions={<CancelButton label={t('Close')} />}>
        <p className="text-muted" style={{ margin: 0 }}>{t('No range to close: each one is confirmed, or the period has not ended.')}</p>
      </Dialog>
    );
  }

  return (
    <Dialog title={titre} width={760} tall onSubmit={confirm} actions={<>
      <CancelButton />
      <SubmitButton busy={busy}>{t('Close#action')} {tn(cochees.length, 'line', 'lines')}</SubmitButton>
    </>}>
      <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
        {t('For each employee, Cursus compares the hours done (approved timesheets counted under the package) with the net target: the package pro rata of the range, minus the deducted absences. The hours beyond go to payroll; the hours not completed are shown, never retained. Each line is recalculated and captured on confirmation.')}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {plages.map(p => {
          const c = p.calc, k = cle(p);
          const bloquee = c.blocages.length > 0, mienne = p.e.id === soi;
          const coche = !bloquee && !mienne && !decochees.has(k);
          return (
            <div key={k} className="boxed" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14 }}>{p.e.nom}</div>
                  <div className="text-muted sub">
                    {equipeLabel(p.e)} · {plageTexte(c)}{t(' · package of ')}{fH(c.forfait)}{c.partiel ? t(' (annualised part time)') : ''}
                    {p.ligne?.statut === 'proposee' && ` · ${p.ligne.version > 1 ? `${t('version ')}${p.ligne.version}${t(', only the gap with the version passed will go (corrective batch)')}` : t('reopened, to confirm#fem')}`}
                  </div>
                </div>
                {bloquee ? <Tag cls="tag-accent">{t('Blocked#fem')}</Tag>
                  : mienne ? <span className="text-muted sub">{t('Your package: closing by another HR administrator')}</span>
                  : (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 13, cursor: 'pointer' }}>
                      <input type="checkbox" checked={coche} onChange={() => basculer(p)} style={{ accentColor: 'var(--color-accent)' }} />
                      {t('Close#action')}
                    </label>
                  )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3) var(--space-6)' }}>
                <Chiffre label={t('Target pro rata')}>{fH(c.cible)}</Chiffre>
                <Chiffre label={t('Deducted absences')}>{c.absences ? `− ${fH(c.absences)}` : '—'}</Chiffre>
                <Chiffre label={t('Net target')}>{fH(c.cibleNette)}</Chiffre>
                <Chiffre label={t('Done#budget')}>{fH(c.realise)}</Chiffre>
                <Chiffre label={t('Gap')}>{`${c.ecart > 0 ? '+' : ''}${fH(c.ecart)}`}</Chiffre>
              </div>
              <div style={{ fontSize: 13 }}>
                {heuresDuesTexte(c)}
                {!c.partiel && c.hfa25 + c.hfa50 > 0 && <span className="text-muted">{t(' · 25 % up to ')}{fH(c.seuil25)} ({tn(c.semaines, 'week worked', 'weeks worked')})</span>}
              </div>
              {c.alertes.map(a => <NoteAccent key={a}>{a}</NoteAccent>)}
              {c.blocages.length > 0 && (
                <ul className="text-muted sub" style={{ margin: 0, paddingLeft: 'var(--space-4)' }}>
                  {c.blocages.slice(0, 5).map(b => <li key={b}>{b}</li>)}
                  {c.blocages.length > 5 && <li>{t('… and ')}{tn(c.blocages.length - 5, 'other blocking', 'other blockings')}</li>}
                </ul>
              )}
            </div>
          );
        })}
        {!clotuables.length && <Empty pad="sm">{t('No line can be closed yet: first remove the blockings.')}</Empty>}
      </div>
      {rien && v.tente && <Bloquant>{rien}</Bloquant>}
      <Fine>
        {t('On approval: ')}{tn(cochees.length, 'line confirmed', 'lines confirmed')}{t(', hours passed by the next payroll batch of their period (items HFA and HCA deactivated as long as payroll has not given their codes: “to enter in Sage”); a range closed by the departure goes with the departure balance. A confirmed line is never redone: to correct it, reopen it. Traced in the journal without any hours.')}
      </Fine>
    </Dialog>
  );
}
