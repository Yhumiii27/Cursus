// Écran Temps, transmission à Sage Paie (components/LotsPaie.tsx) : déplacements en attente du fichier de paie (t031,
// calculés par le serveur : `deplacementsPaie` de l'instantané) et éléments « à saisir dans Sage » des lots (rubrique
// désactivée ou réglage décoché : shared/rules/elements-lot.ts), nominatifs, pour que la paie les saisisse à la main.
// Chantiers en France encore à qualifier (grand déplacement) signalés, avec le lien vers l'écran Missions.
import { plural } from '../../../shared/format.ts';
import { FAMILLES_A_SAISIR, ligneASaisir } from '../../../shared/rules/elements-lot.ts';
import { totauxDeplacements } from '../../../shared/rules/deplacements-paie.ts';
import { periodeLabel } from '../../../shared/rules/paie.ts';
import type { ElementASaisir, LotPaie } from '../../../shared/types.ts';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { Btn, Fine, NoteAccent } from './ui.tsx';
import { t, tn } from '../i18n/langue.ts';

/** Déplacements en attente d'un lot, par période : salariés, quantités, ceux à saisir dans Sage ; chantiers à qualifier. */
export function DeplacementsEnAttente() {
  const d = useDomain();
  const { go } = useStore();
  const { rh } = useRole();
  const dp = d.ds.deplacementsPaie;
  if (!dp || (!dp.elements.length && !dp.aQualifier.length)) return null;
  const periodes = [...new Set(dp.elements.map(x => x.periode))].sort();
  const pays = (code: string) => (code === 'FR' ? 'France' : d.destOf(code)?.pays ?? code);
  return (
    <>
      {periodes.map(p => {
        const l = dp.elements.filter(x => x.periode === p);
        const aSaisir = l.filter(x => x.aSaisir);
        const salaries = [...new Set(l.map(x => x.empId))];
        return (
          <Fine key={p}>
            {t('Trips ')}{/^[aeiou]/.test(periodeLabel(p)) ? t('of #elided') : t('of #before-consonant')}{periodeLabel(p)}{t(': ')}{tn(salaries.length, 'employee#salarie', 'employees#salarie')} ({totauxDeplacements(l)})
            {aSaisir.length > 0 && `${t(' — to enter in Sage: ')}${[...new Set(aSaisir.map(x => x.empId))].map(id => {
              const siens = aSaisir.filter(x => x.empId === id);
              return `${d.personName(id)} (${siens.map(x => `${x.rubrique} ${x.quantite.toLocaleString('fr-FR')}${x.rubrique === 'ETR_JOUR' ? ` ${pays(x.pays)}` : ''}`).join(', ')})`;
            }).join(' ; ')}`}
            {l.some(x => x.rappel) ? t(' · of which back-pay of a closed period') : ''}.
          </Fine>
        );
      })}
      {dp.aQualifier.length > 0 && (
        <NoteAccent>
          {t('Long-distance travel to qualify: ')}{dp.aQualifier.map(c => `${c.chantier} · ${c.nom} (${tn(c.missions, 'assignment', 'assignments')})`).join(', ')}{t(' — nothing goes to payroll for these assignments as long as HR has not qualified them.')}
          {rh && <> <Btn small onClick={() => go('missions')}>{t('Assignments screen')}</Btn></>}
        </NoteAccent>
      )}
    </>
  );
}

/** « 2 éléments à saisir dans Sage : 1 absence, 1 déplacement ». */
export function resumeASaisir(l: readonly ElementASaisir[]): string {
  const familles = [...new Set(l.map(x => x.famille))].map(f => {
    const n = l.filter(x => x.famille === f).length, [s, p] = FAMILLES_A_SAISIR[f] ?? [t('item#element'), t('items#element')];
    return plural(n, s, p);
  });
  return `${tn(l.length, 'item#element', 'items#element')}${t(' to enter in Sage')}${familles.length ? `${t(': ')}${familles.join(', ')}` : ''}`;
}

/** Liste nominative des éléments à saisir dans Sage d'un lot (résumé du lot), pour un lot à confirmer ou le dernier transmis. */
export function ASaisirDuLot({ lot }: { lot: Pick<LotPaie, 'id' | 'statut' | 'resume'> }) {
  const d = useDomain();
  const l = lot.resume.aSaisir ?? [];
  if (!l.length) return null;
  return (
    <Fine>
      {t('Batch no. ')}{lot.id}{lot.statut === 'genere' ? t(' (import to confirm)') : ''} — {resumeASaisir(l)}{t(', absent from the file: ')}{l.map(x => ligneASaisir(x, id => d.personName(id))).join(' ; ')}.
    </Fine>
  );
}
