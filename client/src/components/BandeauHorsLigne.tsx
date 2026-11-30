// Bandeaux de l'application mobile (lot 11, chantier C2, t196), sous l'en-tête de chaque page :
// - « Hors ligne » : le réseau manque ; les heures, une ligne de projet et une demande de congé restent saisissables et
//   partent au retour du réseau ; tout le reste attend le réseau (message de l'action) ;
// - saisies gardées sur l'appareil : « N saisies en attente d'envoi », « À reprendre » après un refus, liste dépliable
//   (components/FileEnAttente.tsx ; « Abandonner… » par le dialogue « confirmer ») ; celles d'un autre espace du compte
//   sont comptées à part (elles partent depuis cet espace, et la déconnexion les efface aussi) ;
// - « Nouvelle version » : la version suivante de Cursus est prête ; « Recharger » la met en place (jamais d'office, pour
//   ne pas perdre une saisie en cours : pwa/enregistrement.ts).
import { useState } from 'react';
import { ArrowClockwiseIcon, CloudSlashIcon, CloudArrowUpIcon } from '@phosphor-icons/react';
import type { ISODate } from '../../../shared/types.ts';
import { appliquerMiseAJour, useEtatPwa } from '../pwa/enregistrement.ts';
import { abandonSaisie } from '../state/confirmations.ts';
import { libelleSaisie } from '../pwa/saisie-hors-ligne.ts';
import { useStore } from '../state/store.tsx';
import { FileEnAttente } from './FileEnAttente.tsx';
import { Btn } from './ui.tsx';
import { t, tn } from '../i18n/langue.ts';

export function BandeauHorsLigne() {
  const { horsLigne: hl, session, openDialog, go } = useStore();
  const { miseAJour } = useEtatPwa();
  const [ouvert, setOuvert] = useState(false);
  const attente = hl.entrees.filter(e => e.etat === 'attente').length;
  const aReprendre = hl.entrees.length - attente;
  const connecte = !!session?.user;
  // Rien à signaler : aucun bandeau (l'espace de la page reste entier).
  if ((hl.enLigne || !connecte) && !hl.entrees.length && !hl.autres && !miseAJour) return null;
  return (
    <div className="bandeaux-pwa">
      {miseAJour && (
        <div className="bandeau-pwa" role="status">
          <ArrowClockwiseIcon size={16} aria-hidden="true" />
          <span className="grow">{t('New version of Cursus ready: reload when your entry is finished.')}</span>
          <Btn small variant="primary" onClick={appliquerMiseAJour}>{t('Reload')}</Btn>
        </div>
      )}
      {/* Sans session (page « Hors ligne » d'une ouverture sans réseau) : la page dit déjà tout. */}
      {!hl.enLigne && connecte && (
        <div className="bandeau-pwa hors-ligne" role="status">
          <CloudSlashIcon size={16} aria-hidden="true" />
          <span className="grow">
            {hl.disponible
              ? t('Offline: your hours and your leave requests are kept on this device and sent when the network is back. The rest waits for the network.')
              : t('Offline: the data shown are no longer updated, and nothing can be saved before the network is back.')}
          </span>
        </div>
      )}
      {connecte && (hl.entrees.length > 0 || hl.autres > 0) && (
        <div className="bandeau-pwa" role="status">
          <CloudArrowUpIcon size={16} aria-hidden="true" />
          <span className="grow">
            {[attente ? `${tn(attente, 'entry awaiting sending', 'entries awaiting sending')}${hl.rejeu ? t(' (sending in progress)') : ''}` : '',
              aReprendre ? `${tn(aReprendre, 'entry', 'entries')}${t(' to take up again')}` : '',
              hl.autres ? `${tn(hl.autres, 'entry kept', 'entries kept')}${t(' in another space')}` : ''].filter(Boolean).join(' · ')}
          </span>
          {attente > 0 && hl.enLigne && <Btn small disabled={hl.rejeu} onClick={() => void hl.rejouer()}>{t('Send now')}</Btn>}
          {hl.entrees.length > 0 && <Btn small onClick={() => setOuvert(o => !o)}>{ouvert ? t('Hide') : t('See')}</Btn>}
        </div>
      )}
      {ouvert && <FileEnAttente entrees={hl.entrees} reprendre={hl.reprendre} occupe={hl.rejeu}
        abandonner={e => openDialog({ type: 'confirmer', c: abandonSaisie(e.id, libelleSaisie(e.nom, e.payload), !!e.conflit) })}
        ouvrirFeuille={e => go('temps', { weekStart: typeof e.payload.week === 'string' ? e.payload.week as ISODate : null })} />}
    </div>
  );
}
