import React from 'react';
import styles from './AlarmOverlay.module.css';
import { Button } from './Button';
import { AlertOctagon, CheckCircle, VolumeX, Volume2, Siren } from 'lucide-react';

export const AlarmOverlay = ({
  isOpen,
  cycle = 1,
  cycleSeconds = 5,
  totalSeconds = 15,
  isMuted = false,
  onImOkay,
  onToggleMute,
  onTriggerSOS
}) => {
  if (!isOpen) return null;

  return (
    <div className={styles.backdrop}>
      <div className={styles.modalContent}>
        <AlertOctagon className={styles.alertIcon} size={64} />
        
        <div>
          <h1 className={styles.title}>CRASH IMPACT DETECTED!</h1>
          <p className={styles.subtitle}>Severe vehicle deceleration & shockwave registered by safety sensors.</p>
        </div>

        <div className={styles.counterContainer}>
          <div className={styles.cycleBadge}>Alarm Phase {cycle} of 3 ({cycleSeconds}s phase)</div>
          <div className={styles.countdownNumber}>{totalSeconds}s</div>
          <div className={styles.escalationNotice}>
            Auto-alerting Emergency Contacts, 108 Ambulance & Hospital Bay in: <strong>{totalSeconds} seconds</strong>
          </div>
        </div>

        <div className={styles.buttonGroup}>
          <Button variant="success" size="large" fullWidth onClick={onImOkay}>
            <CheckCircle size={22} /> I'm Safe (Cancel Emergency Escalation)
          </Button>

          <Button variant="secondary" size="medium" fullWidth onClick={onToggleMute}>
            {isMuted ? <Volume2 size={20} /> : <VolumeX size={20} />}
            {isMuted ? 'Unmute Siren Audio' : 'Mute Loud Siren Audio'}
          </Button>

          {onTriggerSOS && (
            <Button variant="danger" size="large" fullWidth onClick={onTriggerSOS}>
              <Siren size={22} /> Immediate Dispatch SOS Now
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
