// Onglet « Forfait annuel en heures » de l'écran Temps de travail (lot 12, chantier C1, étape 2 ; règles :
// shared/rules/forfait-heures.ts, droits de lecture : components/temps/forfait-heures-vue.ts) :
// - service RH : bandeau des clôtures à faire (plages terminées par période de référence, lignes « à revoir »), ouverture
//   du dialogue de clôture (administrateur RH, dialogs/ClotureForfaitHeuresDialog.tsx) ;
// - suivi de la période en cours, un salarié par ligne : réalisé (feuilles validées sous forfait), cible, projection de fin de
//   plage au rythme des feuilles validées, état de la clôture ; cible nette des absences et heures de paie pour le service
//   RH, la paie et le salarié lui-même seulement ;
// - lignes de clôture enregistrées (service RH, paie) : quantités, état (à confirmer, confirmée, dans un lot, transmise,
//   réglée hors fichier), « à revoir » ; réouverture et annulation avec motif (administrateur RH, jamais pour soi-même :
//   state/confirmations-forfait-heures.ts) ;
// - le collaborateur : son récapitulatif détaillé et ses clôtures confirmées.
import { useMemo, useState } from 'react';
import type { Domain } from '../../../../shared/domain.ts';
import { isoParis } from '../../../../shared/dates.ts';
import { equipeLabel, fH, fmtIso } from '../../../../shared/format.ts';
import { t, tn } from '../../i18n/langue.ts';
import {
  aRevoir, absencesDeduites, DUREE_LEGALE_ANNUELLE, heuresParJour, lignesARevoir, periodeReference, plagesAClore, suiviForfaitHeures, type ClotureForfaitHeures,
  type SuiviForfaitHeures,
} from '../../../../shared/rules/forfait-heures.ts';
import type { Employe } from '../../../../shared/types.ts';
import { useDomain, useRole } from '../../state/derived.ts';
import { annulationClotureForfait, rouvertureClotureForfait } from '../../state/confirmations-forfait-heures.ts';
import { useStore } from '../../state/store.tsx';
import { Empty, Fine, Panel, Tag, Two } from '../ui.tsx';
import {
  etatTexte, groupesAClore, groupeTexte, heuresDuesTexte, periodeTexte, plageTexte, salariesForfaitHeures, voitQuantites, voitRecalcul, type DroitsForfaitHeures,
} from './forfait-heures-vue.ts';

/** Lignes enregistrées affichées avant « Afficher tout l'historique ». */
const LIGNES_VISIBLES = 10;

/** Droits de la personne connectée pour le forfait (forfait-heures-vue.ts). */
export function useDroitsForfaitHeures(): DroitsForfaitHeures {
  const { rh, paie, consultation, manager, collab, soi } = useRole();
  return useMemo(() => ({ rh, paie, consultation, manager, collab, soi }), [rh, paie, consultation, manager, collab, soi]);
}

/** Projection de fin de plage : « 1 650 h au rythme actuel (feuilles validées jusqu'au 4 oct. 2026) ». */
const projectionTexte = (s: SuiviForfaitHeures) =>
  (s.projection == null ? t('less than 4 weeks of approved timesheets: no projection yet') : `${fH(s.projection)}${t(' at the pace of the timesheets approved until ')}${fmtIso(s.couvertJusquau!)}`);

export function RecapForfaitHeures() {
  const d = useDomain();
  const r = useDroitsForfaitHeures();
  const ref = periodeReference(d.ds.settings, d.ti);
  return (
    <>
      {r.rh && <BandeauClotureForfaitHeures />}
      {r.collab
        ? <MonForfaitHeures />
        : <SuiviForfaitHeuresPanel d={d} r={r} titre={`${t('Follow-up of the annual fixed hours · ')}${periodeTexte(ref)}`} />}
      {(r.rh || r.paie || r.collab) && <LignesForfaitHeures />}
      <Fine>
        {t('Target: package pro rata of the days of the range under package (entry, start of the follow-up on ')}{fmtIso(d.ds.settings.forfaitHeuresDebutSuivi)}{t(', departure, amendment), minus the deducted absences (')}{absencesDeduites(d.ds.settings).length === 0 ? t('none#fem') : t('all except statutory paid leave, public holidays off and solidarity day, adjustable list')})
        {d.ds.settings.forfaitHeuresJour ? `, ${fH(d.ds.settings.forfaitHeuresJour)}${t(' per working day')}` : t(', at the package divided by the theoretical working days of the period')}.
        {t(' Beyond the net target: 25 % up to ')}{fH(d.ds.settings.forfaitHeuresSeuil25)}{t(' per week worked under package, 50 % beyond (HFA25, HFA50); under ')}{DUREE_LEGALE_ANNUELLE.toLocaleString('fr-FR')}{t(' h, additional hours at 10 % then 25 % (HCA10, HCA25). Hours not completed: shown, never retained.')}{r.collab || r.manager ? '' : t(' Settings: Settings → Hours count.')}
      </Fine>
    </>
  );
}

/** Bandeau du service RH : clôtures à faire par période de référence, lignes à revoir. */
export function BandeauClotureForfaitHeures() {
  const d = useDomain();
  const { admin } = useRole();
  const { openDialog } = useStore();
  const groupes = useMemo(() => groupesAClore(d, plagesAClore(d)), [d]);
  const revoir = useMemo(() => lignesARevoir(d), [d]);
  if (!groupes.length && !revoir.length) return null;
  return (
    <Panel highlight title={t('Closings of the annual fixed hours to do')} aside={t('Proposed by Cursus, confirmed by the HR administrator')}>
      <div className="list">
        {groupes.map(g => (
          <div key={g.reference.debut} className="list-row" style={{ flexWrap: 'wrap' }}>
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14 }}>{t('Annual fixed hours')} · {periodeTexte(g.reference)}{g.enCours ? '' : `${t(' · ended on #fem')}${fmtIso(g.reference.fin)}`}</div>
              <div className="text-muted sub">{groupeTexte(g)}</div>
            </div>
            {admin
              ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDialog({ type: 'clotureForfaitHeures', periode: g.reference.debut })}>{t('Close#action')}</button>
              : <span className="text-muted sub">{t('Closing by the HR administrator')}</span>}
          </div>
        ))}
        {revoir.map(({ ligne, motif }) => (
          <div key={ligne.id} className="list-row" style={{ flexWrap: 'wrap' }}>
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14 }}>{d.personName(ligne.empId)}{t(' · closing to review')}</div>
              <div className="text-muted sub">{plageTexte(ligne)} · {motif}{t(' · reopen the line to recalculate it')}</div>
            </div>
            <Tag cls="tag-accent">{t('To review')}</Tag>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Suivi de la période en cours : un salarié par ligne (le service RH, la paie, la lecture seule, le manager). */
function SuiviForfaitHeuresPanel({ d, r, titre }: { d: Domain; r: DroitsForfaitHeures; titre: string }) {
  const lignes = useMemo(() => salariesForfaitHeures(d, periodeReference(d.ds.settings, d.ti)).flatMap(e => suiviForfaitHeures(d, e).map(s => ({ e, s }))), [d]);
  if (!lignes.length) {
    return <Panel title={titre}><Empty pad="sm">{t('No employee on annual fixed hours in the period.')}</Empty></Panel>;
  }
  const quantites = lignes.some(({ e }) => voitQuantites(r, e.id));
  // Cible nette (recalculée) en en-tête seulement si chaque ligne la montre : un manager au forfait voit la sienne, jamais
  // celle de son équipe ; la paie lit les quantités des lignes confirmées (`voitRecalcul`).
  const toutesNettes = lignes.every(({ e }) => voitRecalcul(r, e.id));
  return (
    <Panel title={titre} aside={tn(new Set(lignes.map(x => x.e.id)).size, 'employee#salarie', 'employees#salarie')}>
      <div className="scroll-x">
        <table className="table" style={{ fontSize: 13 }}>
          <thead>
            <tr>
              <th>{t('Employee')}</th><th>{t('Range')}</th><th className="right">{t('Done#budget')}</th>
              <th className="right">{toutesNettes ? t('Net target') : t('Target')}</th><th className="right">Projection</th>{quantites && <th>{t('Closing')}</th>}
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ e, s }) => {
              const q = voitQuantites(r, e.id), net = voitRecalcul(r, e.id), c = s.calc;
              return (
                <tr key={`${e.id}|${c.debut}`}>
                  <td><Two main={e.nom} sub={equipeLabel(e)} nowrap /></td>
                  <td><Two main={`${fmtIso(c.debut)} → ${fmtIso(c.fin)}`} sub={`${fH(c.forfait)}${s.enCours ? t(' · in progress') : t(' · ended#fem')}`} nowrap /></td>
                  <td className="right tnum">{fH(c.realise)}</td>
                  <td className="right">
                    {toutesNettes ? <Two main={<span className="tnum">{fH(c.cibleNette)}</span>} sub={c.absences ? `${fH(c.cible)} − ${fH(c.absences)}${t(' of absences')}` : undefined} />
                      : <Two main={<span className="tnum">{fH(c.cible)}</span>} sub={net && c.absences ? `${t('net: #fem')}${fH(c.cibleNette)}` : undefined} />}
                  </td>
                  <td className="right">
                    <Two main={<span className="tnum">{s.projection == null ? '—' : fH(s.projection)}</span>}
                      sub={s.projection != null && s.couvertJusquau ? `${t('as of ')}${fmtIso(s.couvertJusquau)}` : undefined} />
                  </td>
                  {quantites && <td>{q ? <EtatSuivi s={s} revoir={net} /> : <span className="text-muted">—</span>}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!quantites && <Fine>{t('Done from the approved timesheets and target pro rata of attendance; the deducted absences and the payroll hours stay with HR.')}</Fine>}
      {quantites && !toutesNettes && <Fine>{t('Target pro rata of attendance; ')}{r.paie && !r.rh ? t('the deducted absences and the hours due are those of the confirmed closings.') : t('the deducted absences stay with HR.')}</Fine>}
    </Panel>
  );
}

/** État de la clôture d'une plage suivie ; « à revoir » (recalculé) pour le service RH et le salarié lui-même seulement. */
function EtatSuivi({ s, revoir }: { s: SuiviForfaitHeures; revoir: boolean }) {
  if (s.ligne) return <Two main={etatTexte(s.ligne, null)} sub={revoir && s.revoir ? `${t('to review: ')}${s.revoir}` : undefined} />;
  return <span className="text-muted">{s.enCours ? t('current period') : t('to close')}</span>;
}

/** Récapitulatif du collaborateur : sa plage de la période en cours, puis ses clôtures confirmées. */
function MonForfaitHeures() {
  const d = useDomain();
  const { me } = useRole();
  const e = me != null ? d.emp(me) : undefined;
  const suivis = useMemo(() => (e ? suiviForfaitHeures(d, e) : []), [d, e]);
  const ref = periodeReference(d.ds.settings, d.ti);
  if (!e || !suivis.length) {
    return <Panel title={`${t('My annual fixed hours · ')}${periodeTexte(ref)}`}><Empty pad="sm">{t('No period under annual fixed hours this year.')}</Empty></Panel>;
  }
  return <>{suivis.map(s => <FicheSuivi key={s.calc.debut} e={e} s={s} titre={`${t('My annual fixed hours · ')}${periodeTexte(ref)}`} />)}</>;
}

/** Détail d'une plage suivie, pour le salarié lui-même. */
function FicheSuivi({ e, s, titre }: { e: Employe; s: SuiviForfaitHeures; titre: string }) {
  const d = useDomain();
  const c = s.calc;
  const ecartProjete = s.projection == null ? null : s.projection - c.cibleNette;
  const rows: [string, string][] = [
    [t('Range under package'), plageTexte(c)],
    [t('Package'), fH(c.forfait)],
    [t('Approved done'), fH(c.realise)],
    [t('Target pro rata'), fH(c.cible)],
    [t('Deducted absences'), c.absences ? `${fH(c.absences)} (${fH(heuresParJour(d.ds.settings, c.forfait, c.reference))}${t(' per working day')})` : t('none#fem')],
    [t('Net target'), fH(c.cibleNette)],
    [t('Projection at the end of the range'), projectionTexte(s)],
  ];
  if (ecartProjete != null) rows.push([t('Projected gap'), `${ecartProjete > 0 ? '+' : ''}${fH(ecartProjete)}`]);
  if (!s.enCours) rows.push([t('Hours due to date'), heuresDuesTexte(c)]);
  return (
    <Panel title={titre} aside={e.nom}>
      <div className="list">
        {rows.map(([k, v]) => (
          <div key={k} className="list-row" style={{ flexWrap: 'wrap' }}>
            <div className="grow text-muted sub">{k}</div>
            <div className="tnum" style={{ fontSize: 14 }}>{v}</div>
          </div>
        ))}
      </div>
      <Fine>
        {s.ligne ? `${t('Closing: ')}${etatTexte(s.ligne, null)}.` : s.enCours ? t('The range will be closed by HR at its end; your hours beyond the net target will then be paid to you.') : t('Range ended: closing to be done by HR.')}
        {t(' Indicative projection, at the pace of your approved timesheets; hours not completed are never retained.')}
      </Fine>
    </Panel>
  );
}

/** Jour de Paris d'un horodatage. */
const jour = (at: string) => fmtIso(isoParis(new Date(at)));

/** Confirmation, réouverture ou annulation d'une ligne : date, auteur et, pour le service RH, motif. */
function historiqueTexte(l: ClotureForfaitHeures, rh: boolean): string | undefined {
  if (l.statut === 'annulee' && l.annuleeLe) return `${t('cancelled on #fem-lower')}${jour(l.annuleeLe)}${l.annuleePar ? ` · ${l.annuleePar}` : ''}${rh && l.annuleeMotif ? `${t(' · reason: ')}${l.annuleeMotif}` : ''}`;
  if (l.statut === 'proposee' && l.rouverteLe) return `${t('reopened on #fem')}${jour(l.rouverteLe)}${l.rouvertePar ? ` · ${l.rouvertePar}` : ''}${rh && l.rouverteMotif ? `${t(' · reason: ')}${l.rouverteMotif}` : ''}`;
  return l.confirmeeLe ? `${t('confirmed on #fem')}${jour(l.confirmeeLe)}${l.confirmeePar ? ` · ${l.confirmeePar}` : ''}` : undefined;
}

/** Lignes de clôture enregistrées (service RH, paie, le collaborateur pour les siennes), les plus récentes d'abord. */
function LignesForfaitHeures() {
  const d = useDomain();
  const { admin, rh, collab, soi } = useRole();
  const { openDialog } = useStore();
  const [tout, setTout] = useState(false);
  const lignes = useMemo(() => [...(d.ds.cloturesForfaitHeures ?? [])].filter(l => l.statut !== 'annulee' || rh)
    .sort((a, b) => b.debut.localeCompare(a.debut) || a.empId - b.empId || b.version - a.version), [d, rh]);
  if (!lignes.length) return collab ? null : <Panel title={t('Recorded closings')}><Empty pad="sm">{t('No recorded closing.')}</Empty></Panel>;
  const derniere = (l: ClotureForfaitHeures) => !lignes.some(x => x.empId === l.empId && x.debut === l.debut && x.version > l.version);
  const actions = (l: ClotureForfaitHeures) => {
    if (!admin || l.empId === soi || !derniere(l) || l.statut === 'annulee') return null;
    const nom = d.personName(l.empId);
    const rouvrir = l.statut === 'confirmee' && !(l.lotId != null && !l.sage);
    const annuler = !l.sage && l.lotId == null;
    return (
      <div className="actions-end">
        {l.statut === 'proposee' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDialog({ type: 'clotureForfaitHeures', periode: periodeReference(d.ds.settings, l.debut).debut })}>{t('Confirm')}</button>}
        {rouvrir && <button type="button" className="btn btn-ghost btn-sm" onClick={() => openDialog({ type: 'confirmer', c: rouvertureClotureForfait(l, nom) })}>{t('Reopen')}</button>}
        {annuler && <button type="button" className="btn btn-ghost btn-sm" onClick={() => openDialog({ type: 'confirmer', c: annulationClotureForfait(l, nom) })}>{t('Cancel')}</button>}
      </div>
    );
  };
  return (
    <Panel title={collab ? t('My closings of the annual fixed hours') : t('Recorded closings')} aside={tn(lignes.length, 'line', 'lines')}>
      <div className="scroll-x">
        <table className="table" style={{ fontSize: 13 }}>
          <thead>
            <tr>{!collab && <th>{t('Employee')}</th>}<th>{t('Range')}</th><th className="right">{t('Net target')}</th><th className="right">{t('Done#budget')}</th><th>{t('Hours')}</th><th>{t('State')}</th>{admin && <th></th>}</tr>
          </thead>
          <tbody>
            {(tout ? lignes : lignes.slice(0, LIGNES_VISIBLES)).map(l => {
              // « À revoir » recalculé sur l'instantané : service RH seulement (celui de la paie masque la nature des absences).
              const revoir = l.statut === 'confirmee' && derniere(l) && rh ? aRevoir(d, l) : null;
              return (
                <tr key={l.id}>
                  {!collab && <td><Two main={d.personName(l.empId)} sub={l.version > 1 ? `${t('version ')}${l.version}` : undefined} nowrap /></td>}
                  <td><Two main={`${fmtIso(l.debut)} → ${fmtIso(l.fin)}`} sub={`${fH(l.forfait)} · ${l.motifFin === 'periode' ? t('end of period') : l.motifFin === 'sortie' ? t('departure#lower') : t('amendment#lower')}`} /></td>
                  <td className="right"><Two main={<span className="tnum">{fH(l.cible - l.absences)}</span>} sub={l.absences ? `${fH(l.cible)} − ${fH(l.absences)}` : undefined} /></td>
                  <td className="right tnum">{fH(l.realise)}</td>
                  <td>{heuresDuesTexte(l)}</td>
                  <td>
                    <Two main={<>{l.statut === 'annulee' ? <Tag cls="tag-neutral">{t('Cancelled#fem')}</Tag> : etatTexte(l, null)}{revoir && <> <Tag cls="tag-accent">{t('To review')}</Tag></>}</>}
                      sub={revoir ?? historiqueTexte(l, rh)} />
                  </td>
                  {admin && <td className="right">{actions(l)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {lignes.length > LIGNES_VISIBLES && (
        <div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setTout(x => !x)}>{tout ? t('Show the last lines') : `${t('Show the whole history (')}${tn(lignes.length, 'line', 'lines')})`}</button></div>
      )}
      {rh && <Fine>{t('Reasons for reopening and cancellation: visible to HR only, never passed to payroll, to the employee or to the journal of actions.')}</Fine>}
    </Panel>
  );
}
