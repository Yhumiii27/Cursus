// Évaluation d'une formation (lot 7, chantier C, t121 ; shared/rules/evaluation-formation.ts) : avis à chaud du salarié
// (note de 1 à 5) ou efficacité à froid (efficace, partiellement, pas efficace), avec un commentaire facultatif. Ouvert par
// le salarié (Mon espace), son manager (Formations, avis de manager à froid) ou le service RH (détail de la session : avis
// recueilli au nom du salarié). Une nouvelle saisie remplace la précédente ; l'auteur de l'avis peut le retirer, après
// confirmation. Fenêtres de saisie et formations concernées : `refusEvaluation`, commun avec le serveur.
import { useState } from 'react';
import { fmtIso } from '../../../shared/format.ts';
import {
  ciblesEvaluation, COMMENTAIRE_EVALUATION_MAX, EFFICACITE_LABEL, evaluationDe, NOTE_MAX, NOTE_MIN, refusEvaluation, TYPE_EVALUATION_LABEL,
} from '../../../shared/rules/evaluation-formation.ts';
import type { EfficaciteFormation, RepondantEvaluation, TypeEvaluation } from '../../../shared/types.ts';
import { Bloquant, CancelButton, Dialog, Field, Static, SubmitButton, useVerification } from '../components/Dialog.tsx';
import { Btn, Fine, Seg } from '../components/ui.tsx';
import { useDomain, useRole } from '../state/derived.ts';
import { useStore } from '../state/store.tsx';
import { t } from '../i18n/langue.ts';

const NOTES: [string, string][] = Array.from({ length: NOTE_MAX - NOTE_MIN + 1 }, (_, i) => String(NOTE_MIN + i)).map(n => [n, n]);
const EFFICACITES = Object.entries(EFFICACITE_LABEL) as [EfficaciteFormation, string][];
/** Libellé de la note : 1 « pas du tout satisfait » … 5 « très satisfait » (source anglaise, traduite au rendu). */
const ECHELLE = '1: not at all satisfied · 5: very satisfied';

export function EvaluationDialog({ cle, quand, repondant: demande }: { cle: string; quand: TypeEvaluation; repondant?: RepondantEvaluation }) {
  const d = useDomain();
  const { rh, manager, me, soi } = useRole();
  const { run, closeDialog } = useStore();
  const c = ciblesEvaluation(d).find(x => x.cle === cle);
  // De qui est l'avis : le sien ; celui du manager sur son équipe ; sinon recueilli par le service RH.
  const sienne = !!c && c.empId === soi && !(rh && demande === 'manager');
  const repondant: RepondantEvaluation = sienne ? 'salarie' : manager && c?.empId !== me ? 'manager' : demande ?? 'salarie';
  const avant = c ? evaluationDe(d.ds.evaluationsFormation, c, quand, repondant) : null;
  const [note, setNote] = useState(avant?.note != null ? String(avant.note) : '');
  const [efficacite, setEfficacite] = useState<EfficaciteFormation | ''>(avant?.efficacite ?? '');
  const [commentaire, setCommentaire] = useState(avant?.commentaire ?? '');
  const [busy, setBusy] = useState(false);
  const [retirer, setRetirer] = useState(false);
  const v = useVerification();
  if (!c) {
    return (
      <Dialog title={t('Evaluate a training course')} actions={<CancelButton label={t('Close')} />}>
        <Bloquant>{t('This training course can no longer be evaluated (session reopened, training attended cancelled).')}</Bloquant>
      </Dialog>
    );
  }
  const refus = refusEvaluation(d.ds.settings, d.ti, c, quand, repondant, rh && !sienne);
  const erreurNote = quand === 'chaud' && !note ? t('Choose a score from 1 to 5') : null;
  const erreurEfficacite = quand === 'froid' && !efficacite ? t('Choose an answer') : null;
  const qui = sienne ? '' : repondant === 'manager' && !manager ? t(' — opinion of the manager') : ` — ${d.personName(c.empId)}`;

  const envoyer = async () => {
    if (busy || !v.verifier(refus, erreurNote, erreurEfficacite)) return;
    setBusy(true);
    const r = await run('evaluation.enregistrer', {
      participationId: c.participationId, formationSuivieId: c.formationSuivieId, type: quand, repondant,
      ...(quand === 'chaud' ? { note: Number(note) } : { efficacite }), commentaire: commentaire.trim(),
    });
    setBusy(false);
    if (r.ok) closeDialog();
  };
  const supprimer = async () => {
    setBusy(true);
    const r = await run('evaluation.retirer', { id: avant!.id });
    setBusy(false);
    if (r.ok) closeDialog();
    else setRetirer(false);
  };

  return (
    <Dialog title={`${t('Evaluation ')}${TYPE_EVALUATION_LABEL[quand].toLowerCase()}${qui}`} width={560} onSubmit={envoyer}
      confirmation={retirer ? {
        texte: t('Remove this opinion? It will no longer count in the indicators of the training course; it can be given again as long as the evaluation is open.'),
        bouton: t('Remove the opinion'), occupe: busy, confirmer: supprimer, annuler: () => setRetirer(false),
      } : null}
      actions={<>
        {avant && <Btn onClick={() => setRetirer(true)} disabled={busy}>{t('Remove the opinion')}</Btn>}
        <CancelButton />
        <SubmitButton busy={busy}>{avant ? t('Edit the opinion') : t('Save the opinion')}</SubmitButton>
      </>}>
      <div className="grid-2">
        <Field label={t('Training#course')}><Static>{c.intitule}<div className="text-muted sub">{c.organisme}</div></Static></Field>
        <Field label={c.fin === c.debut ? t('Date') : t('Dates')}><Static>{c.fin === c.debut ? fmtIso(c.fin) : `${t('from #date')}${fmtIso(c.debut)}${t(' to #date')}${fmtIso(c.fin)}`}</Static></Field>
      </div>
      {refus && <Bloquant>{refus}.</Bloquant>}
      {quand === 'chaud' ? (
        <Field label={sienne ? t('Your satisfaction') : t('Satisfaction of the employee')} requis erreur={v.erreur(erreurNote)}>
          <Seg name="eval-note" label={t('Score from 1 to 5')} value={note} options={NOTES} onChange={setNote} style={{ alignSelf: 'flex-start' }} />
          <span className="text-muted sub">{t(ECHELLE)}</span>
        </Field>
      ) : (
        <Field label={repondant === 'manager' ? t('Was the training course effective for this employee?') : t('Was the training course useful to you in your work?')} requis erreur={v.erreur(erreurEfficacite)}>
          <Seg name="eval-efficacite" label={t('Effectiveness of the training course')} value={efficacite} options={EFFICACITES} onChange={setEfficacite} style={{ flexWrap: 'wrap', alignSelf: 'flex-start' }} />
        </Field>
      )}
      <Field label={t('Comment (optional)')} htmlFor="eval-comm">
        <textarea className="input short" id="eval-comm" rows={3} maxLength={COMMENTAIRE_EVALUATION_MAX} value={commentaire} onChange={e => setCommentaire(e.target.value)}
          placeholder={quand === 'chaud' ? t('Content, facilitation, organisation, what will be useful to you…') : t('What has changed in the work, what is still missing…')} />
      </Field>
      <Fine>
        {repondant === 'manager'
          ? t('Only HR reads your comment; the employee does not see your opinion. The answers feed the indicators by organisation and by training course.')
          : sienne
            ? t('Only HR reads your comment; your manager does not see your opinion. The answers feed, without your name, the indicators by organisation and by training course.')
            : t('Opinion collected by HR on behalf of the employee (paper form, conversation): the employee will be able to edit it in their space as long as the evaluation is open.')}
      </Fine>
    </Dialog>
  );
}
