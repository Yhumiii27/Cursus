// Salariés d'un lot de paie sans matricule de paie (shared/rules/matricules.ts) : avertissement avant la transmission à
// Sage Paie — transmis sous leur matricule Cursus en simulation, refusés d'une transmission réelle.
import { sansMatriculePaie } from '../../../shared/rules/matricules.ts';
import { useData, useStore } from '../state/store.tsx';
import { NoteAccent } from './ui.tsx';
import { t, tn } from '../i18n/langue.ts';

export function SansMatriculePaie({ empIds }: { empIds: number[] }) {
  const data = useData();
  const { session } = useStore();
  const sans = sansMatriculePaie(data.employes, data.today, empIds);
  if (!sans.length) return null;
  // Toute transmission qui n'est pas une simulation (API, fichier d'import…) refuse ces salariés.
  const reel = !!session && session.integrations.sage !== 'simulation';
  return (
    <NoteAccent>
      {tn(sans.length, 'employee without a payroll number', 'employees without a payroll number')}{t(': ')}{sans.map(e => e.nom).join(', ')}.
      {' '}{reel ? t('The transmission will be refused: enter it on their sheet.') : t('Simulation: passed under the Cursus number; a real transmission will refuse them.')}
    </NoteAccent>
  );
}
