// Solde de sortie (t128) : tableau des compteurs à la date de sortie (dialogue de sortie, avant confirmation) et section
// de la fiche d'un salarié dont la sortie est enregistrée : solde photographié à l'enregistrement, état de sa
// transmission à la paie, impression et export CSV (client/src/solde-sortie.ts). Service RH, paie et lecture seule :
// les autres profils ne reçoivent pas les soldes photographiés (server/src/dataset.ts).
import { DownloadSimpleIcon, PrinterIcon } from '@phosphor-icons/react';
import { fmtIso } from '../../../shared/format.ts';
import { etatSortie, lignesEtat, quantiteTexte, resumeEtat, soldeCourant, transmisTexte } from '../../../shared/rules/solde-sortie.ts';
import type { Employe, EtatSortie } from '../../../shared/types.ts';
import { downloadCsv, matriculesImprimes, printDocument } from '../print.ts';
import { csvSoldeSortie, sectionsSoldeSortie, sourceSolde, type SoldeAffiche } from '../solde-sortie.ts';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { Btn, Fine, NoteAccent } from './ui.tsx';
import { t } from '../i18n/langue.ts';

const cellule = (n: number | null, unite: 'j' | 'h') => (n == null ? '—' : quantiteTexte(n, unite));

/** Compteurs à la date de sortie : droit ou acquis, pris, posés, solde ; lignes émises à la paie en gras. */
export function EtatSortieTableau({ etat }: { etat: EtatSortie }) {
  const lignes = lignesEtat(etat);
  if (!lignes.length) return <Fine>{t('No leave counter managed by Cursus for this contract.')}</Fine>;
  return (
    <div className="scroll-x">
      <table className="table" style={{ fontSize: 13 }}>
        <thead><tr><th>{t('Counter')}</th><th className="right">{t('Entitlement or acquired')}</th><th className="right">{t('Taken#plural')}</th><th className="right">{t('Booked#plural')}</th><th className="right">{t('Balance')}</th></tr></thead>
        <tbody>
          {lignes.map(l => (
            <tr key={l.libelle} style={l.rubrique ? { fontWeight: 600 } : undefined}>
              <td>{l.libelle}</td>
              <td className="right tnum nowrap">{cellule(l.droit, l.unite)}</td>
              <td className="right tnum nowrap">{cellule(l.pris, l.unite)}</td>
              <td className="right tnum nowrap">{cellule(l.poses, l.unite)}</td>
              <td className="right tnum nowrap">{cellule(l.solde, l.unite)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Section « Solde de sortie » de la fiche : photographie (ou, pour le service RH, calcul du jour pour une sortie
 * enregistrée avant qu'elle existe), points à voir, transmission, impression et export ; soldes transmis puis remplacés
 * (sortie annulée ou déplacée), rappelés. Un calcul du jour différent de la photographie est signalé au service RH tant
 * que le solde n'est pas parti à la paie (une feuille ou une absence corrigée depuis). La paie et la lecture seule ne
 * voient pas de calcul du jour : sans la nature des absences (ni, pour la lecture seule, l'acquisition calculée par le
 * serveur), il pourrait différer de celui du service RH.
 */
export function SoldeSortieFiche({ e }: { e: Employe }) {
  const d = useDomain();
  const { rh, paie, consultation } = useRole();
  const { notify } = useStore();
  if (!(rh || paie || consultation) || !e.motifSortie || !e.fin) return null;
  const solde = soldeCourant(d.ds.soldesSortie, e.id);
  const remplaces = (d.ds.soldesSortie ?? []).filter(s => s.empId === e.id && s.remplaceLe);
  const historique = remplaces.length > 0 && (
    <Fine>{remplaces.map(s => `${t('Balance on ')}${fmtIso(s.date)} ${transmisTexte(s)}${t(', replaced on ')}${fmtIso(s.remplaceLe!.slice(0, 10))}${t(' (departure cancelled or changed): difference to regularise in Sage.')}`).join(' ')}</Fine>
  );
  if (!solde && !rh) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        <div className="text-muted sub">{t('Departure balance not captured (departure recorded before this version): to ask HR.')}</div>
        {historique}
      </div>
    );
  }
  const x: SoldeAffiche = { etat: solde?.etat ?? etatSortie(d, e, e.fin), solde };
  // Comparaison au calcul du jour : service RH seulement (la paie ne reçoit pas la nature des absences).
  const aJour = rh && solde && solde.lotId == null ? resumeEtat(etatSortie(d, e, e.fin)) : null;
  const imprimer = () => { if (!printDocument(`${t('Departure balance — ')}${e.nom}`, `${e.poste}${t(' · last day of the contract on ')}${fmtIso(x.etat.date)}`, sectionsSoldeSortie(d, e, x), e.id, matriculesImprimes(e))) notify(t('Allow pop-up windows to print the departure balance'), true); };
  const exporter = () => { const l = csvSoldeSortie(d, e, x); downloadCsv(l.fichier, l.head, l.rows, e.id); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <div>
        <div className="text-muted sub">{t('Departure balance on ')}{fmtIso(x.etat.date)}</div>
        <div style={{ fontSize: 14 }}>{resumeEtat(x.etat)}</div>
        <div className="text-muted sub">{sourceSolde(d, x)}</div>
      </div>
      <EtatSortieTableau etat={x.etat} />
      {x.etat.avertissements.map(a => <NoteAccent key={a}>{a}</NoteAccent>)}
      {aJour && aJour !== resumeEtat(x.etat) && (
        <NoteAccent>{t('Calculation to date different (')}{aJour}{t('): a timesheet or an absence has changed since. Edit the departure to capture the balance again.')}</NoteAccent>
      )}
      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        <Btn small icon={<PrinterIcon size={14} />} onClick={imprimer}>{t('Print the statement')}</Btn>
        <Btn small icon={<DownloadSimpleIcon size={14} />} onClick={exporter}>{t('Export (CSV)')}</Btn>
      </div>
      {historique}
      <Fine>{t('Amount of the allowance calculated by Sage Paie (one-tenth rule or salary maintenance); time savings account paid out in full; RTT taken in excess is reported, without automatic deduction.')}</Fine>
    </div>
  );
}
