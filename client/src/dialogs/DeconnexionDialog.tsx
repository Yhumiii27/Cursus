// Déconnexion avec des saisies encore gardées sur l'appareil (lot 11, chantier C2, t196) : elles seraient perdues (la file
// est purgée à la déconnexion, pour que la personne suivante n'en hérite pas). La personne peut d'abord les envoyer
// (réseau revenu) ou se déconnecter quand même.
import { CancelButton, Dialog, SubmitButton } from '../components/Dialog.tsx';
import { Fine } from '../components/ui.tsx';
import { useStore } from '../state/store.tsx';
import { t, tn } from '../i18n/langue.ts';

export function DeconnexionDialog({ n }: { n: number }) {
  const { logout, closeDialog, horsLigne: hl } = useStore();
  const quitter = async () => { closeDialog(); await logout(); };
  return (
    <Dialog centre title={t('Sign out')} width={480} onSubmit={quitter} actions={<>
      <CancelButton />
      <SubmitButton>{t('Sign out anyway')}</SubmitButton>
    </>}>
      <p style={{ margin: 0, fontSize: 14 }}>
        {tn(n, 'entry has not been sent yet', 'entries have not been sent yet')}{t(': signing out ')}{n > 1 ? t('erases them#plural') : t('erases it')}{t(' from this device.')}
      </p>
      <Fine>{hl.enLigne ? t('The network is back: cancel, then “Send now” from the banner.') : t('Wait for the network to come back to send them, or redo them later.')}</Fine>
    </Dialog>
  );
}
