// Astreintes (t049, lot 7, étape 2), écran Temps : planning des astreintes (manager pour son équipe, espace RH pour tous ;
// planifier, modifier, annuler avec motif), interventions déclarées sur la feuille de la semaine (déclarer, retirer) et
// astreintes terminées en attente de la paie (AST_H, AST_PER, « à saisir dans Sage » tant que les rubriques sont
// désactivées). Règles : shared/rules/astreintes.ts et shared/rules/astreintes-paie.ts ; actions :
// server/src/actions/astreintes.ts. Le récapitulatif mensuel du salarié est au portail (AstreintesPortail.tsx).
import { useState } from 'react';
import { PlusIcon } from '@phosphor-icons/react';
import { addD, parse } from '../../../shared/dates.ts';
import { cap, equipeLabel, fH, fmtIso } from '../../../shared/format.ts';
import {
  astreinteActive, astreinteCommencee, debutAstreinte, finAstreinte, heuresAstreinte, heureTexte, instant, periodeAstreinteTexte,
} from '../../../shared/rules/astreintes.ts';
import { elementsAstreintes, etatPaieAstreinte, totauxAstreintes } from '../../../shared/rules/astreintes-paie.ts';
import { periodeLabel, rubriquesPaie } from '../../../shared/rules/paie.ts';
import type { Astreinte, Employe, ISODate } from '../../../shared/types.ts';
import { annulationAstreinte, retraitIntervention } from '../state/confirmations-astreintes.ts';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { ETAT_ASTREINTE, etatAstreinte, type EtatAstreinte, maintenant, peutPlanifier, salariesPlanifiables } from './astreintes-etat.ts';
import { Btn, Empty, Fine, Panel, Seg, Tag, Two } from './ui.tsx';
import { t, tn } from '../i18n/langue.ts';

type Vue = 'semaine' | 'avenir' | 'passees' | 'annulees';
/** Libellés en sources anglaises, traduits au rendu. */
const VUES: [Vue, string][] = [['semaine', 'Week shown'], ['avenir', 'In progress and upcoming'], ['passees', 'Completed#fem-plural'], ['annulees', 'Cancelled#fem-plural']];

/** « Mer. 14 oct. » */
const jourCourt = (j: ISODate) => cap(parse(j).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }));

/**
 * Planning des astreintes (écran Temps) : celles de la semaine affichée (par défaut, avec la navigation de la page), à
 * venir, terminées ou annulées. Manager : son équipe (et les équipes rattachées, en consultation) ; espace RH : tous les
 * salariés (la paie et la lecture seule consultent, sans les motifs) ; référent HSE et collaborateur : rien ici.
 */
export function PlanningAstreintes({ wk }: { wk: ISODate }) {
  const d = useDomain();
  const role = useRole();
  const { openDialog } = useStore();
  const [vue, setVue] = useState<Vue>('semaine');
  const voit = role.manager || role.rh || role.paie || role.consultation;
  if (!voit) return null;

  const m = maintenant(d.ti);
  const planifiables = salariesPlanifiables(d, role);
  const lundi = instant(wk, '00:00'), lundiSuivant = instant(addD(wk, 7), '00:00');
  const etats = new Map((d.ds.astreintes ?? []).map(a => [a.id, etatAstreinte(a, m)]));
  const garder = (a: Astreinte, e: EtatAstreinte) => vue === 'semaine' ? e !== 'annulee' && debutAstreinte(a) < lundiSuivant && finAstreinte(a) > lundi
    : vue === 'avenir' ? e === 'avenir' || e === 'encours' : vue === 'passees' ? e === 'terminee' : e === 'annulee';
  const liste = (d.ds.astreintes ?? []).filter(a => garder(a, etats.get(a.id)!))
    .sort((a, b) => (vue === 'passees' || vue === 'annulees' ? debutAstreinte(b) - debutAstreinte(a) : debutAstreinte(a) - debutAstreinte(b)) || a.id - b.id);
  const interventions = (id: number) => (d.ds.interventionsAstreinte ?? []).filter(x => x.astreinteId === id);
  const vide = vue === 'semaine' ? t('No on-call period this week.') : vue === 'avenir' ? t('No on-call period in progress or upcoming.') : vue === 'passees' ? t('No completed on-call period.') : t('No cancelled on-call period.');

  return (
    <Panel head={
      <div className="panel-head" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <h2>{t('On-call schedule')}</h2>
          <div className="text-muted sub">{tn(liste.length, 'on-call period', 'on-call periods')}{t(' · notice period: ')}{d.ds.settings.astreinteDelaiPrevenance}{t(' days')}</div>
        </div>
        <div className="actions-end" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Seg name="astreintes-vue" label={t('On-call periods shown')} value={vue} options={VUES.map(([v, l]) => [v, t(l)] as [Vue, string])} onChange={setVue} style={{ flexWrap: 'wrap' }} />
          {planifiables.length > 0 && <Btn variant="primary" small icon={<PlusIcon size={14} />} onClick={() => openDialog({ type: 'astreinte' })}>{t('Plan an on-call period')}</Btn>}
        </div>
      </div>
    }>
      {liste.length === 0 ? <Empty pad="sm">{vide}</Empty> : (
        <div className="scroll-x">
          {/* Nom du tableau en attribut : un texte masqué (sr-only, en position absolue) élargirait la page au téléphone. */}
          <table className="table" style={{ fontSize: 13 }} aria-label={`${t('On-call periods: ')}${t(VUES.find(([v]) => v === vue)![1]).toLowerCase()}`}>
            <thead><tr><th scope="col">{t('Employee')}</th><th scope="col">{t('Period')}</th><th scope="col">Interventions</th><th scope="col">{t('State')}</th><th scope="col" aria-label="Actions"></th></tr></thead>
            <tbody>
              {liste.map(a => {
                const e = d.emp(a.empId), etat = etats.get(a.id)!, ints = interventions(a.id);
                const planifie = !!e && peutPlanifier(d, role, e);
                const paie = role.espaceRh ? etatPaieAstreinte(a) : null;
                return (
                  <tr key={a.id}>
                    <td><Two main={e?.nom ?? '—'} sub={a.equipe ?? (e ? equipeLabel(e) : '')} nowrap /></td>
                    <td>
                      <Two main={cap(periodeAstreinteTexte(a))}
                        sub={`${fH(heuresAstreinte(a))}${t(' · communicated on ')}${fmtIso(a.communiqueLe)}${a.motif ? `${t(' · short notice: ')}${a.motif}` : ''}${a.annuleLe ? `${t(' · cancelled on #fem')}${fmtIso(a.annuleLe.slice(0, 10))}${a.annuleMotif ? `${t(': ')}${a.annuleMotif}` : ''}` : ''}${paie ? ` · ${paie}` : ''}`} />
                    </td>
                    <td className="nowrap">{ints.length ? `${tn(ints.length, 'intervention', 'interventions')} · ${fH(ints.reduce((n, x) => n + x.heures, 0))}` : '—'}</td>
                    <td><Tag cls={ETAT_ASTREINTE[etat].cls}>{t(ETAT_ASTREINTE[etat].label)}</Tag></td>
                    <td className="right">
                      {planifie && (etat === 'avenir' || etat === 'encours') && (
                        <div className="actions-end">
                          <button type="button" className="btn btn-ghost btn-sm" aria-label={`${t('Edit the on-call period of ')}${e!.nom} ${periodeAstreinteTexte(a)}`}
                            onClick={() => openDialog({ type: 'astreinte', id: a.id })}>{etat === 'encours' ? t('Bring the end forward') : t('Edit')}</button>
                          {etat === 'avenir' && (
                            <button type="button" className="btn btn-ghost btn-sm" aria-label={`${t('Cancel the on-call period of ')}${e!.nom} ${periodeAstreinteTexte(a)}`}
                              onClick={() => openDialog({ type: 'confirmer', c: annulationAstreinte(a, e!.nom) })}>{t('Cancel')}</button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Fine>
        {t('Schedule communicated to the employee by e-mail, with the event for their calendar. An on-call period can be edited or cancelled until its start; after that, only its end can be brought forward. The interventions are declared on the employee’s timesheet; on-call time without intervention counts as rest.')}
      </Fine>
    </Panel>
  );
}

/**
 * Feuille de temps de la semaine : astreintes du salarié qui la couvrent et interventions déclarées (jour de leur début),
 * avec « Déclarer une intervention » et « Retirer » tant que la feuille se saisit. Rien sans astreinte ni intervention.
 */
export function InterventionsFeuille({ emp, wk, editable }: { emp: Employe; wk: ISODate; editable: boolean }) {
  const d = useDomain();
  const { openDialog } = useStore();
  const { me } = useRole();
  const m = maintenant(d.ti);
  const lundi = instant(wk, '00:00'), lundiSuivant = instant(addD(wk, 7), '00:00'), dimanche = addD(wk, 6);
  const astreintes = (d.ds.astreintes ?? []).filter(a => a.empId === emp.id && astreinteActive(a) && debutAstreinte(a) < lundiSuivant && finAstreinte(a) > lundi)
    .sort((a, b) => debutAstreinte(a) - debutAstreinte(b));
  const ints = (d.ds.interventionsAstreinte ?? []).filter(x => x.empId === emp.id && x.jour >= wk && x.jour <= dimanche)
    .sort((a, b) => a.jour.localeCompare(b.jour) || a.debut.localeCompare(b.debut));
  if (!astreintes.length && !ints.length) return null;
  const declarable = editable && astreintes.some(a => astreinteCommencee(a, m));
  const qui = emp.id === me ? t('You are on call ') : `${emp.nom}${t(' is on call ')}`;

  return (
    <div className="boxed-lg" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-3)' }}>
      <div className="item-head">
        <div>
          <div style={{ fontSize: 14 }}>{t('On-call#title')}</div>
          <div className="text-muted sub">{qui}{astreintes.map(a => periodeAstreinteTexte(a)).join(', ') || t('this week')}</div>
        </div>
        {declarable && (
          <Btn small variant="secondary" style={{ flex: 'none' }}
            onClick={() => openDialog({ type: 'interventionAstreinte', empId: emp.id, jour: d.ti >= wk && d.ti <= dimanche ? d.ti : dimanche })}>{t('Declare an intervention')}</Btn>
        )}
      </div>
      {ints.map(x => (
        <div key={x.id} className="list-row" style={{ alignItems: 'center' }}>
          <div className="grow" style={{ fontSize: 13 }}>
            {jourCourt(x.jour)} · {t('from #heure')}{heureTexte(x.debut)}{t(' to #heure')}{heureTexte(x.fin)}{x.fin <= x.debut ? t(' (the next day)') : ''} · <span className="tnum">{fH(x.heures)}</span>
          </div>
          {editable && <Btn small style={{ flex: 'none' }} onClick={() => openDialog({ type: 'confirmer', c: retraitIntervention(x, emp.nom) })}>{t('Remove')}</Btn>}
        </div>
      ))}
      <Fine>
        {ints.length ? t('Hours carried by the line “On-call intervention” of the timesheet, which is not entered by hand. ') : t('No intervention declared this week. ')}
        {t('An intervention is actual work; 11 consecutive hours of rest are due after its end.')}
      </Fine>
    </div>
  );
}

/** Astreintes terminées en attente d'un lot de paie (écran Temps, components/LotsPaie.tsx) : AST_H et AST_PER, ou à saisir dans Sage. */
export function AstreintesEnAttente() {
  const d = useDomain();
  const elements = elementsAstreintes(d, '9999-12', rubriquesPaie(d.ds.rubriquesPaie), maintenant(d.ti));
  if (!elements.length) return null;
  const dansLeFichier = elements.filter(x => x.codeSage), aSaisir = elements.filter(x => !x.codeSage);
  const parSalarie = (l: typeof elements) => [...new Set(l.map(x => x.empId))]
    .map(id => { const s = l.filter(x => x.empId === id); return `${d.personName(id)} (${totauxAstreintes(s)}, ${[...new Set(s.map(x => periodeLabel(x.periode)))].join(', ')})`; }).join(' ; ');
  return (
    <Fine>
      {dansLeFichier.length > 0 && `${t('Completed on-call periods in the next batch of their period: ')}${parSalarie(dansLeFichier)}. `}
      {aSaisir.length > 0 && `${t('Completed on-call periods to enter in Sage (items AST_H and AST_PER deactivated): ')}${parSalarie(aSaisir)}${t('; each batch lists them in its summary.')}`}
    </Fine>
  );
}
