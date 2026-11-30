// Planifier ou modifier une astreinte (t049, lot 7, étape 2) : manager direct ou service RH, jamais pour soi-même. Les
// contrôles sont ceux du serveur (`controlerAstreinte`, shared/rules/astreintes.ts), affichés champ par champ à l'envoi :
// délai de prévenance réglé (15 jours par défaut, art. R3121-3) — en dessous, motif des circonstances exceptionnelles, et
// jamais moins d'un jour franc —, contrat, salarié mineur, autre astreinte, absence en vigueur. Une astreinte commencée ne
// change plus que de fin, avancée (une prolongation est une nouvelle astreinte). Le salarié reçoit un e-mail avec
// l'événement d'agenda, sauf quand la modification ne touche que le motif.
import { useState } from 'react';
import { fH } from '../../../shared/format.ts';
import {
  astreinteCommencee, bornesIntervention, controlerAstreinte, delaiCourtTexte, type EmployeAstreinte, heuresAstreinte, MOTIF_ASTREINTE_MAX, periodeAstreinteTexte, prevenance, reglagesAstreinte,
} from '../../../shared/rules/astreintes.ts';
import { ChoixCollaborateur } from '../components/ChoixCollaborateur.tsx';
import { Bloquant, CancelButton, Controles, Dialog, Field, Static, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Fine } from '../components/ui.tsx';
import { maintenant, salariesPlanifiables } from '../components/astreintes-etat.ts';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { t } from '../i18n/langue.ts';

/** Salarié des contrôles tant qu'aucun n'est choisi : seuls les dates, les heures et le délai sont contrôlés. */
const SANS_SALARIE: EmployeAstreinte = { id: 0, nom: '', entree: '0001-01-01', fin: null, typeContrat: 'cdi', naissance: 0 };

/** `id` : astreinte à modifier ; sinon planification, `empId` présélectionné (planning de l'écran Temps). */
export function AstreinteDialog({ empId, id }: { empId?: number | null; id?: number | null }) {
  const d = useDomain();
  const role = useRole();
  const { run, closeDialog } = useStore();
  const existante = id != null ? (d.ds.astreintes ?? []).find(a => a.id === id) ?? null : null;
  const choix = salariesPlanifiables(d, role);
  const [sel, setSel] = useState<number | null>(() => existante?.empId ?? empId ?? (choix.length === 1 ? choix[0].id : null));
  const [du, setDu] = useState(existante?.du ?? '');
  const [debut, setDebut] = useState(existante?.debut ?? '18:00');
  const [au, setAu] = useState(existante?.au ?? '');
  const [fin, setFin] = useState(existante?.fin ?? '08:00');
  const [motif, setMotif] = useState(existante?.motif ?? '');
  const [busy, setBusy] = useState(false);
  const v = useVerification();
  if (id != null && !existante) return null;

  const emp = sel != null ? d.emp(sel) : undefined;
  const s = d.ds.settings;
  const m = maintenant(d.ti);
  const commencee = !!existante && astreinteCommencee(existante, m);
  const ints = existante ? (d.ds.interventionsAstreinte ?? []).filter(x => x.astreinteId === existante.id) : [];
  const finInterventions = ints.length ? Math.max(...ints.map(x => bornesIntervention(x).fin)) : null;
  // Contrôles du serveur, sur la saisie telle qu'elle sera envoyée ; sans collaborateur choisi, ceux des dates et heures.
  const r = controlerAstreinte(d.ds, emp ?? SANS_SALARIE, { du, debut, au, fin, motif }, d.ti, s, existante, finInterventions, m);
  const e = emp ? r.erreurs : { ...r.erreurs, general: undefined };
  const empErr = !emp ? t('Choose the on-call employee.') : null;
  // Délai de prévenance de la saisie (à venir seulement) : le motif s'affiche dès qu'il est trop court.
  const pr = !commencee && /^\d{4}-\d{2}-\d{2}$/.test(du) ? prevenance(du, d.ti, s) : null;
  const motifVisible = !commencee && (!!pr?.court || !!motif.trim());
  const heures = r.valeurs ? heuresAstreinte(r.valeurs) : null;

  const pickDu = (x: string) => { setDu(x); if (!au || au < x) setAu(x); };
  const confirm = async () => {
    if (busy || !v.verifier(empErr, e.du, e.debut, e.au, e.fin, e.motif, e.general)) return;
    setBusy(true);
    const corps = { du, debut, au, fin, ...(motifVisible ? { motif: motif.trim() } : {}) };
    const res = existante ? await run('astreinte.modifier', { id: existante.id, ...corps }) : await run('astreinte.planifier', { empId: sel, ...corps });
    setBusy(false);
    if (res.ok) closeDialog();
  };

  return (
    <Dialog title={existante ? t('Edit the on-call period') : t('Plan an on-call period')} width={560} onSubmit={confirm} actions={<>
      <CancelButton />
      <SubmitButton busy={busy}>{existante ? t('Save') : t('Plan the on-call period')}</SubmitButton>
    </>}>
      <Field label={t('Employee')} htmlFor={existante || empId != null ? undefined : 'ast-emp'} requis={!existante && empId == null} erreur={v.erreur(empErr)}>
        {existante || empId != null
          ? <Static>{emp?.nom ?? '—'}</Static>
          : <ChoixCollaborateur id="ast-emp" emps={choix} valeur={sel} onChange={setSel} requis erreur={v.erreur(empErr)} />}
      </Field>
      {commencee && <Fine muted={false}>{t('On-call period started ')}{periodeAstreinteTexte(existante!)}{t(': only its end can be brought forward (an extension is planned as a new on-call period).')}</Fine>}
      <div className="grid-2">
        <Field label={t('First day')} htmlFor="ast-du" requis erreur={v.erreur(e.du)}>
          <input className="input" id="ast-du" type="date" value={du} disabled={commencee} onChange={ev => pickDu(ev.target.value)} />
        </Field>
        <Field label={t('From#heure')} htmlFor="ast-debut" requis erreur={v.erreur(e.debut)}>
          <input className="input" id="ast-debut" type="time" value={debut} disabled={commencee} onChange={ev => setDebut(ev.target.value)} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label={t('Last day')} htmlFor="ast-au" requis erreur={v.erreur(e.au)}>
          <input className="input" id="ast-au" type="date" value={au} min={du || undefined} onChange={ev => setAu(ev.target.value)} />
        </Field>
        <Field label={t('Until#heure')} htmlFor="ast-fin" requis erreur={v.erreur(e.fin)}>
          <input className="input" id="ast-fin" type="time" value={fin} onChange={ev => setFin(ev.target.value)} />
        </Field>
      </div>
      {motifVisible && (
        <Field label={<>{t('Exceptional circumstances')}{!pr?.court && <span className="who">{t(' · optional')}</span>}</>} htmlFor="ast-motif" requis={!!pr?.court} erreur={v.erreur(e.motif)}>
          <textarea className="input short" id="ast-motif" rows={2} maxLength={MOTIF_ASTREINTE_MAX + 20} value={motif} onChange={ev => setMotif(ev.target.value)}
            placeholder={t('Replacement of an absent employee, breakdown of a critical piece of equipment…')} style={{ resize: 'vertical' }} />
          <span className="text-muted sub">{t('Communicated to the employee in the e-mail; visible to their manager and HR, never copied into the journal')}</span>
        </Field>
      )}
      {pr?.court && !pr.refus && <Fine muted={false}>{delaiCourtTexte(pr, s)}.</Fine>}
      {emp && <Controles msgs={r.avertissements.map(text => ({ text, bad: false }))} />}
      {v.tente && e.general && <Bloquant>{e.general}</Bloquant>}
      <Fine>
        {heures != null ? `${fH(heures)}${t(' of on-call duty. ')}` : ''}
        {t('Schedule communicated to the employee today, by e-mail with the event for their calendar, at least ')}{reglagesAstreinte(s).astreinteDelaiPrevenance}{t(' days before the start (art. R3121-3). The interventions are then declared on their timesheet: actual work, followed by a rest of 11 hours.')}
      </Fine>
    </Dialog>
  );
}
