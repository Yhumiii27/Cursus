// Mes astreintes (t049, lot 7, étape 2), portail du salarié : astreintes en cours et à venir, et récapitulatif mensuel
// remis au salarié (art. R3121-2) — heures d'astreinte du mois, périodes, interventions (jour, heures, durée) et forme de la
// compensation réglée (Paramètres → Astreintes) —, à l'écran et imprimable (ou enregistré en PDF, impression tracée au
// journal). Mêmes nombres que la paie (shared/rules/astreintes.ts, `bilanMensuel` : heures d'horloge du mois, période
// comptée le mois où elle commence). Seul ce qui est accompli compte (R3121-2 : heures « accomplies ») : une astreinte
// pas encore commencée, encore annulable, n'y figure pas, et le mois en cours, arrêté à l'instant présent, est marqué
// provisoire. Rien sans astreinte.
import { useState } from 'react';
import { PrinterIcon } from '@phosphor-icons/react';
import { parse } from '../../../shared/dates.ts';
import { cap, fH, fmtIso } from '../../../shared/format.ts';
import {
  astreinteActive, baremeTexte, bilanMensuel, bilanTexte, COMPENSATION_LABEL, compensationAstreinte, compensationQuantiteTexte, debutAstreinte, finAstreinte,
  heuresAstreinte, heureTexte, instant, periodeAstreinteTexte, reglagesAstreinte,
} from '../../../shared/rules/astreintes.ts';
import { periodeLabel } from '../../../shared/rules/paie.ts';
import type { Astreinte, Dataset, Employe, InterventionAstreinte } from '../../../shared/types.ts';
import { matriculesImprimes, printDocument, type PrintSection } from '../print.ts';
import { useDomain } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { ETAT_ASTREINTE, etatAstreinte, maintenant } from './astreintes-etat.ts';
import { Btn, Fine, NoteAccent, Panel, Tag } from './ui.tsx';
import { t } from '../i18n/langue.ts';

/**
 * Mois (« AAAA-MM ») où le salarié a accompli au moins une heure d'astreinte avant l'instant `jusqua` (minutes d'horloge,
 * `maintenant`), du plus récent au plus ancien : une astreinte pas encore commencée n'en donne aucun, et le mois de sa
 * fin n'est retenu que s'il en porte des heures (fin le 1er à 0 h : rien dans ce mois, comme `partsAstreinte` de la paie).
 */
export function moisAstreintes(astreintes: readonly Astreinte[], empId: number, jusqua: number): string[] {
  const out = new Set<string>();
  for (const a of astreintes) {
    if (a.empId !== empId || !astreinteActive(a) || debutAstreinte(a) >= jusqua) continue;
    for (let m = a.du.slice(0, 7); m <= a.au.slice(0, 7); m = moisApres(m)) {
      if (m === a.du.slice(0, 7) || bilanMensuel([a], [], empId, m, jusqua).heures > 0) out.add(m);
    }
  }
  return [...out].sort().reverse();
}
const moisApres = (m: string) => { const y = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };

/** Mois pas encore écoulé à l'instant `jusqua` : son récapitulatif est provisoire. */
export const moisProvisoire = (mois: string, jusqua: number) => instant(`${moisApres(mois)}-01`, '00:00') > jusqua;

/** « 10/10/2026 à 9 h » : instant d'arrêt d'un récapitulatif provisoire. */
const arreteAu = (jusqua: number) => { const iso = new Date(jusqua * 60_000).toISOString(); return `${fmtIso(iso.slice(0, 10))}${t(' at ')}${heureTexte(iso.slice(11, 16))}`; };

/** Titre du récapitulatif (écran et document imprimé), « provisoire » tant que le mois n'est pas écoulé. */
export const titreRecapitulatif = (mois: string, jusqua: number) =>
  `${t('On-call summary — ')}${periodeLabel(mois)}${moisProvisoire(mois, jusqua) ? t(' (provisional, current month)') : ''}`;

/** Forme de la compensation, telle que le récapitulatif l'indique (« Financière : montant sur le bulletin de paie »). */
export function compensationTexte(s: Partial<Dataset['settings']> | undefined): string {
  const r = reglagesAstreinte(s);
  // lot 17 — barème réglé (CU-051) : dit avec la référence de l'accord.
  const bareme = baremeTexte(s);
  if (bareme) return `${COMPENSATION_LABEL[r.astreinteCompensation]} · ${bareme}${r.astreinteAccord ? ` (${r.astreinteAccord})` : ''}`;
  return r.astreinteCompensation === 'repos' ? `${COMPENSATION_LABEL.repos}${t(': duration set by the on-call agreement')}${r.astreinteAccord ? ` (${r.astreinteAccord})` : ''}` : COMPENSATION_LABEL.financiere;
}

/**
 * lot 17 — compensation du mois (CU-051) : celle des astreintes commencées dans le mois et terminées avant `jusqua` (comme la
 * paie, qui l'émet au mois du début, une fois l'astreinte terminée) ; null sans barème ou sans astreinte terminée.
 */
export function compensationDuMois(ds: Pick<Dataset, 'astreintes' | 'settings'>, empId: number, mois: string, jusqua: number): string | null {
  const parts = (ds.astreintes ?? []).filter(a => a.empId === empId && astreinteActive(a) && a.du.slice(0, 7) === mois && finAstreinte(a) <= jusqua)
    .map(a => compensationAstreinte(a, ds.settings)).filter(c => c != null);
  if (!parts.length) return null;
  return compensationQuantiteTexte({ rubrique: parts[0].rubrique, quantite: Math.round(parts.reduce((n, c) => n + c.quantite, 0) * 100) / 100 });
}

/**
 * Sections du récapitulatif mensuel imprimé (art. R3121-2) : totaux du mois, astreintes, interventions, compensation.
 * Les astreintes à cheval sur deux mois y figurent avec leurs seules heures du mois. Seul ce qui est accompli avant
 * `jusqua` compte ; le mois en cours est dit provisoire, arrêté à cet instant.
 */
export function sectionsRecapitulatif(ds: Pick<Dataset, 'astreintes' | 'interventionsAstreinte' | 'settings'>, e: Pick<Employe, 'id'>, mois: string, jusqua: number): PrintSection[] {
  const b = bilanMensuel(ds.astreintes, ds.interventionsAstreinte, e.id, mois, jusqua);
  const astreintes = (ds.astreintes ?? []).filter(a => a.empId === e.id && astreinteActive(a) && debutAstreinte(a) < jusqua && a.du.slice(0, 7) <= mois && a.au.slice(0, 7) >= mois)
    .map(a => ({ a, ici: bilanMensuel([a], [], e.id, mois, jusqua).heures })).filter(x => x.ici > 0 || x.a.du.slice(0, 7) === mois)
    .sort((x, y) => x.a.du.localeCompare(y.a.du) || x.a.debut.localeCompare(y.a.debut));
  const ints = interventionsDuMois(ds.interventionsAstreinte, e.id, mois, jusqua);
  const provisoire = moisProvisoire(mois, jusqua);
  const compensation = compensationDuMois(ds, e.id, mois, jusqua);
  return [
    {
      title: t('Totals of the month'), rows: [
        [t('On-call hours'), fH(b.heures)],
        [t('Periods started in the month'), String(b.periodes)],
        [t('Interventions (actual work)'), b.interventions ? `${b.interventions} · ${fH(b.heuresInterventions)}` : t('none#fem')],
        [t('Form of the compensation'), compensationTexte(ds.settings)],
        // lot 17 — montant ou durée, quand le barème est réglé.
        ...(compensation ? [[t('Compensation of the on-call periods started in the month'), compensation] as [string, string]] : []),
      ],
    },
    {
      title: t('On-call periods'),
      table: {
        head: [t('Period'), t('Total duration'), t('Of which this month')],
        rows: astreintes.map(({ a, ici }) => [cap(periodeAstreinteTexte(a)), `${fH(heuresAstreinte(a))}${finAstreinte(a) > jusqua ? t(' planned (in progress)') : ''}`, fH(ici)]),
      },
    },
    ...(ints.length ? [{
      title: t('Declared interventions'),
      table: { head: [t('Day'), t('From#col'), t('At#time'), t('Duration')], rows: ints.map(x => [fmtIso(x.jour), heureTexte(x.debut), `${heureTexte(x.fin)}${x.fin <= x.debut ? t(' (next day)') : ''}`, fH(x.heures)]) },
    }] : []),
    {
      title: t('Good to know'),
      text: (provisoire ? `${t('Current month: provisional summary, stopped at ')}${arreteAu(jusqua)}${t(', which only counts the hours already completed; it will be final once the month has passed. ')}` : '')
        + t('Summary given each month to the employee (art. R3121-2). The interventions are actual work, paid with the other hours of the timesheet (overtime, night and Sunday hours included); on-call time without intervention counts as rest.'),
    },
  ];
}

/** Interventions d'un salarié qui commencent dans le mois, avant `jusqua`, dans l'ordre. */
const interventionsDuMois = (list: readonly InterventionAstreinte[] | undefined, empId: number, mois: string, jusqua: number) =>
  (list ?? []).filter(x => x.empId === empId && x.jour.slice(0, 7) === mois && instant(x.jour, x.debut) < jusqua).sort((a, b) => a.jour.localeCompare(b.jour) || a.debut.localeCompare(b.debut));

/** Bloc « Mes astreintes » du portail : prochaines astreintes et récapitulatif mensuel. */
export function AstreintesPortail({ e }: { e: Employe }) {
  const d = useDomain();
  const { notify } = useStore();
  const m = maintenant(d.ti);
  const tous = moisAstreintes(d.ds.astreintes ?? [], e.id, m);
  const [choix, setChoix] = useState<string | null>(null);
  const prochaines = (d.ds.astreintes ?? []).filter(a => a.empId === e.id && ['avenir', 'encours'].includes(etatAstreinte(a, m)))
    .sort((a, b) => a.du.localeCompare(b.du) || a.debut.localeCompare(b.debut));
  if (!tous.length && !prochaines.length) return null;
  // Mois du récapitulatif : le plus récent par défaut (aucun tant que la première astreinte n'a pas commencé).
  const mois = choix && tous.includes(choix) ? choix : tous[0] ?? null;
  const b = mois ? bilanMensuel(d.ds.astreintes, d.ds.interventionsAstreinte, e.id, mois, m) : null;
  const ints = mois ? interventionsDuMois(d.ds.interventionsAstreinte, e.id, mois, m) : [];
  const provisoire = !!mois && moisProvisoire(mois, m);
  const imprimer = () => {
    if (!mois) return;
    if (!printDocument(titreRecapitulatif(mois, m), `${e.nom} · ${e.poste}`, sectionsRecapitulatif(d.ds, e, mois, m), e.id, matriculesImprimes(e))) {
      notify(t('Allow pop-up windows to print the summary'), true);
    }
  };

  return (
    <Panel title={t('My on-call duty')} aside={mois && <Btn small icon={<PrinterIcon size={14} />} onClick={imprimer}>{t('Print the summary')}</Btn>} style={{ gap: 'var(--space-3)' }}>
      {prochaines.map(a => (
        <div key={a.id} className="item-head">
          <div><div style={{ fontSize: 14 }}>{cap(periodeAstreinteTexte(a))}</div><div className="text-muted sub">{fH(heuresAstreinte(a))}{t(' · communicated on ')}{fmtIso(a.communiqueLe)}</div></div>
          <Tag cls={ETAT_ASTREINTE[etatAstreinte(a, m)].cls} style={{ flex: 'none' }}>{t(ETAT_ASTREINTE[etatAstreinte(a, m)].label)}</Tag>
        </div>
      ))}
      {mois && b && (<>
        <div className="field">
          <label htmlFor="ast-recap-mois">{t('Summary of the month')}</label>
          <select className="input" id="ast-recap-mois" value={mois} onChange={ev => setChoix(ev.target.value)} style={{ maxWidth: 240 }}>
            {tous.map(x => <option key={x} value={x}>{cap(periodeLabel(x))}</option>)}
          </select>
        </div>
        <NoteAccent>{provisoire ? `${t('Provisional (current month, hours completed to date): ')}${bilanTexte(b)}` : cap(bilanTexte(b))}</NoteAccent>
        {ints.map(x => (
          <div key={x.id} className="sub">{cap(parse(x.jour).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}{t(': intervention from ')}{heureTexte(x.debut)}{t(' to #heure')}{heureTexte(x.fin)} ({fH(x.heures)})</div>
        ))}
      </>)}
      <div className="sub">{t('Compensation: ')}{compensationTexte(d.ds.settings)}</div>
      {mois && compensationDuMois(d.ds, e.id, mois, m) && <div className="sub">{t('Compensation of the month: ')}{compensationDuMois(d.ds, e.id, mois, m)}</div>}
      <Fine>
        {t('Summary of on-call hours and their compensation given each month (art. R3121-2). Your interventions are actual work, on your timesheet; after each one, 11 consecutive hours of rest are due.')}
      </Fine>
    </Panel>
  );
}
