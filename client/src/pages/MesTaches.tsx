// « Mes tâches » (Norma 2.4, norma/charte/COQUE.md § 2 bis.4) : toutes les tâches de la personne dans toute la suite —
// celles de Cursus (sa projection, server/src/taches-publiees.ts) et celles des autres outils (matrix.pub_taches) —, en
// liste, tableau ou calendrier, composant `MyTasks` de la charte repris tel quel (client/src/i18n/charte.ts,
// client/src/charte/lien.tsx). Vue et portée dans l'adresse (`?vue=`, `?portee=outil` : Cursus seul, vue « Cet outil »).
// Phase 1 : rien ne se décide ni ne se déplace ici ; chaque tâche s'ouvre dans son outil (lien profond).
import { MyApprovals } from '../../../norma/charte/ds/MyApprovals.tsx';
import { MyTasks } from '../../../norma/charte/ds/MyTasks.tsx';
import { Segmented } from '../../../norma/charte/ds/Segmented.tsx';
import type { TaskRow } from '../../../norma/charte/ds/task-rules.ts';
import { BarreOutils, EnTetePage } from '../layout/Coque.tsx';
import { t } from '../i18n/langue.ts';
import { useStore } from '../state/store.tsx';
import { useTaches } from '../state/taches.ts';

/** Lignes de la portée : toute la suite, ou celles de Cursus seulement. */
export const dansLaPortee = (lignes: readonly TaskRow[], portee: 'suite' | 'outil') => (portee === 'outil' ? lignes.filter(r => r.outil === 'cursus') : [...lignes]);

/** Bandeau de la simulation (démonstration) : les tâches des autres outils sont fictives. */
function Simulees({ oui }: { oui: boolean }) {
  return oui ? <p className="text-muted head-note">{t('Tasks of the other tools simulated (demonstration data set)')}</p> : null;
}

const Chargement = () => <div className="loading">{t('Loading…')}</div>;

export function MesTaches() {
  const { data, ui, setUi } = useStore();
  const taches = useTaches(data);
  return (
    <div className="page">
      <EnTetePage titre={t('My tasks')} />
      <BarreOutils>
        <Segmented
          label={t('Scope')}
          value={ui.tachesPortee}
          onChange={v => setUi({ tachesPortee: v })}
          options={[{ value: 'suite', label: t('Whole suite') }, { value: 'outil', label: t('This tool') }]}
        />
      </BarreOutils>
      {!taches ? <Chargement /> : (
        <>
          <Simulees oui={taches.simulees && ui.tachesPortee === 'suite'} />
          <MyTasks tool="cursus" items={dansLaPortee(taches.lignes, ui.tachesPortee)} today={taches.aujourdhui} view={ui.tachesVue}
            onView={v => setUi({ tachesVue: v })} unavailable={ui.tachesPortee === 'suite' ? taches.indisponibles : []} />
        </>
      )}
    </div>
  );
}

/** « Mes approbations » (COQUE.md § 2 bis.5) : décisions attendues dans toute la suite, plus celles des sept derniers jours. */
export function MesApprobations() {
  const { data } = useStore();
  const taches = useTaches(data);
  return (
    <div className="page">
      <EnTetePage titre={t('My approvals')} />
      {!taches ? <Chargement /> : (
        <>
          <Simulees oui={taches.simulees} />
          <MyApprovals tool="cursus" items={taches.lignes} today={taches.aujourdhui} unavailable={taches.indisponibles} />
        </>
      )}
    </div>
  );
}
