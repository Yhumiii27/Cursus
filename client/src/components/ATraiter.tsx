// Encart « À traiter » de l'accueil (Norma 2.4, COQUE.md § 2 bis.2) : les trois premières tâches et approbations ouvertes
// de la personne dans toute la suite (par échéance), et un lien vers « Mes tâches ». Rien quand il n'y en a aucune.
// Chaque ligne s'ouvre dans son outil (lien profond) ; un titre sensible d'un autre outil ne montre que son type.
import { isOpen, shownTitle, sortTasks } from '../../../norma/charte/ds/task-rules.ts';
import { DueText, TaskSource } from '../../../norma/charte/ds/TaskParts.tsx';
import { t } from '../i18n/langue.ts';
import { useStore } from '../state/store.tsx';
import { useTaches } from '../state/taches.ts';
import { Panel } from './ui.tsx';

export function ATraiter() {
  const { data, go } = useStore();
  const taches = useTaches(data);
  const ouvertes = taches ? sortTasks(taches.lignes.filter(isOpen)) : [];
  if (!taches || !ouvertes.length) return null;
  return (
    <Panel title={t('To handle')} aside={
      <a href="/taches" className="btn btn-ghost btn-sm" onClick={e => { e.preventDefault(); go('taches'); }}>{t('All my tasks')}</a>
    }>
      <ul className="coque-appr-list">
        {ouvertes.slice(0, 3).map(r => (
          <li key={`${r.outil}:${r.tache_id}`} className="coque-appr-row">
            <TaskSource outil={r.outil} />
            <span className="coque-appr-main">
              <a className="coque-task-title" href={r.lien} target={r.outil !== 'cursus' ? '_blank' : undefined} rel="noopener">{shownTitle(r, 'cursus')}</a>
              <span className="coque-task-sub">{r.type_libelle}{r.objet_ref ? ` · ${r.objet_ref}` : ''}</span>
            </span>
            <DueText row={r} today={taches.aujourdhui} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
