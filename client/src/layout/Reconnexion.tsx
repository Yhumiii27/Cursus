// Reconnexion après l'expiration de la session (12 h), par-dessus l'écran : la page et le dialogue ouverts
// restent montés, avec leur saisie, et le reste de l'écran est inerte. Compte Cursus ou démonstration :
// mot de passe, puis les actions interrompues sont rejouées. Compte Microsoft : la connexion passe par
// Microsoft (redirection) ; le brouillon du dialogue ouvert est gardé dans l'onglet et restauré au retour.
import { useRef, useState, type FormEvent } from 'react';
import { Field, Static } from '../components/Dialog.tsx';
import { useModale } from '../components/focus.ts';
import { useStore } from '../state/store.tsx';
import { t, tn } from '../i18n/langue.ts';

export function Reconnexion() {
  const { reconnexion: rc, dialog, reconnecter, reconnecterMicrosoft, abandonnerReconnexion } = useStore();
  const [pwd, setPwd] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useModale(ref, true);
  if (!rc) return null;
  const microsoft = rc.methode === 'microsoft';
  // Démonstration : mot de passe quelconque, aucun pour l'espace RH (comme à la connexion).
  const needPwd = rc.methode === 'local' || (rc.methode === 'demo' && rc.role !== 'rh');
  const attente = rc.enAttente ? tn(rc.enAttente, 'interrupted action', 'interrupted actions') : null;

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (busy || (needPwd && !pwd)) return;
    setBusy(true);
    const err = await reconnecter(pwd);
    setBusy(false);
    setError(err);
    if (err) setPwd('');
  };

  return (
    <div className="dialog-backdrop reconnexion">
      <form ref={ref} tabIndex={-1} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="rc-titre" aria-describedby="rc-texte" onSubmit={submit}>
        <div className="dialog-title" id="rc-titre">{t('Session expired')}</div>
        <div className="dialog-body">
          <p id="rc-texte" style={{ margin: 0 }}>
            {t('Your session has ended: sign in again to continue. ')}{dialog ? t('The page and the open form stay') : t('The page stays')}{t(' as they are.')}
          </p>
          <Field label={t('Account')}><Static>{rc.compte.nom} · {rc.compte.identifiant}</Static></Field>
          {microsoft ? (
            <p className="text-muted fine">
              {t('You will go through the Microsoft sign-in page, then come back here.')}
              {dialog && t(' The entry of the open form is kept on this computer and put back in place on return.')}
              {attente && ` ${attente} ${rc.enAttente > 1 ? t('have not been saved#fem-plural') : t('has not been saved#fem')}${t(': approve again on return.')}`}
            </p>
          ) : (
            <>
              {needPwd && (
                <Field label={t('Password')} htmlFor="rc-pwd">
                  <input className="input" id="rc-pwd" type="password" value={pwd} onChange={e => setPwd(e.target.value)} autoComplete="current-password" autoFocus />
                </Field>
              )}
              {attente && <p className="text-muted fine">{attente} {rc.enAttente > 1 ? t('will be saved#fem-plural') : t('will be saved#fem')}{t(' as soon as you sign in again.')}</p>}
            </>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={abandonnerReconnexion} disabled={busy}>{t('Change account')}</button>
          {microsoft
            ? <button type="button" className="btn btn-primary" autoFocus onClick={() => location.assign(reconnecterMicrosoft())}>{t('Sign in again with Microsoft')}</button>
            : <button type="submit" className="btn btn-primary" autoFocus={!needPwd} disabled={busy || (needPwd && !pwd)}>{t('Sign in again')}</button>}
        </div>
      </form>
    </div>
  );
}
