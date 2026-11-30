// Variables de paie d'une période (écran Temps, espace RH, t028) : export CSV pour le contrôle de la paie — une ligne par
// salarié, code Sage et origine (semaine d'une feuille, absence), avec la quantité, le détail et le lot (ou « en attente
// d'un lot »). Réservé à l'administrateur RH et au gestionnaire de paie : le code d'une absence révèle sa catégorie.
// Fichier produit et tracé par le serveur (GET /api/paie/variables/:periode, server/src/variables-paie.ts).
import { useState } from 'react';
import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { periodeLabel, periodeOuverte } from '../../../shared/rules/paie.ts';
import { api } from '../api.ts';
import { useDomain } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { Btn, Fine, SectionLabel } from './ui.tsx';
import { t } from '../i18n/langue.ts';

/** `periodes` : périodes des lots et de ce qui attend un lot, la plus récente d'abord ; la période ouverte s'y ajoute. */
export function VariablesPaie({ periodes }: { periodes: string[] }) {
  const d = useDomain();
  const { notify } = useStore();
  const ouverte = periodeOuverte(d.ti, d.ds.settings.clotureJour);
  const liste = [...new Set([ouverte, ...periodes])].sort().reverse();
  const [periode, setPeriode] = useState(ouverte);
  const [busy, setBusy] = useState(false);

  const exporter = async () => {
    setBusy(true);
    try {
      await api.variablesPaie(periode);
      notify(`${t('Payroll variables ')}${/^[aeiou]/.test(periodeLabel(periode)) ? t('of #elided') : t('of #before-consonant')}${periodeLabel(periode)}${t(' exported — export traced in the journal')}`);
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SectionLabel>{t('Variables of the period')}</SectionLabel>
      <div className="actions-end" style={{ justifyContent: 'flex-start', alignItems: 'center', flexWrap: 'wrap' }}>
        <label htmlFor="variables-periode" className="text-muted" style={{ fontSize: 13 }}>{t('Pay period')}</label>
        <select className="input" id="variables-periode" value={periode} onChange={e => setPeriode(e.target.value)} style={{ maxWidth: 220 }}>
          {liste.map(p => <option key={p} value={p}>{periodeLabel(p)}</option>)}
        </select>
        <Btn small icon={<DownloadSimpleIcon size={14} />} disabled={busy} onClick={exporter}>{t('Export (CSV)')}</Btn>
      </div>
      <Fine>
        {t('Payroll number, employee, Sage code, label, quantity and detail (week, or absence and its dates, back-pay of a closed period, regularisation; trip with its country and its dates): lines of the batches generated or passed for the period, then what is still awaiting a batch. An item without an active payroll item (trips as long as their setting is unticked, departure balance, absence) appears there “To enter in Sage”: absent from the file, payroll enters it by hand. The nature of an absence never appears there; its item tells its category, hence an export reserved for payroll. Each export is traced in the journal.')}
      </Fine>
    </>
  );
}
