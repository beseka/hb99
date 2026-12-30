import { useState } from 'react';
import type { AppSettings } from '../domain/goal';
import { Icon } from '../shared/ui/Icon';

export function ReminderModal({
  settings,
  onClose,
  onSave,
}: {
  settings: AppSettings;
  onClose: () => void;
  onSave: (patch: Partial<AppSettings>) => void;
}) {
  const [enabled, setEnabled] = useState(settings.reminderEnabled);
  const [time, setTime] = useState(settings.reminderTime || '20:00');
  const [status, setStatus] = useState<string | null>(null);
  const lang = settings.language;

  const requestPerm = async () => {
    if (typeof Notification === 'undefined') {
      setStatus(lang === 'en' ? 'Notifications are not supported in this browser.' : 'Bu tarayıcı bildirimleri desteklemiyor.');
      return false;
    }
    if (Notification.permission === 'granted') return true;
    const result = await Notification.requestPermission();
    if (result !== 'granted') {
      setStatus(lang === 'en' ? 'Notification permission denied.' : 'Bildirim izni reddedildi.');
      return false;
    }
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enabled) {
      const ok = await requestPerm();
      if (!ok) return;
    }
    onSave({ reminderEnabled: enabled, reminderTime: time });
    onClose();
  };

  const sendTest = async () => {
    const ok = await requestPerm();
    if (!ok) return;
    new Notification('BuildYou Mandala', {
      body:
        lang === 'en'
          ? 'Time to log your daily habits!'
          : 'Günlük alışkanlıklarını işaretleme zamanı!',
    });
    setStatus(lang === 'en' ? 'Test notification sent!' : 'Test bildirimi gönderildi!');
  };

  return (
    <>
      <div className="modal-shade" onClick={onClose} />
      <div className="chart-modal" role="dialog" aria-modal="true" aria-label="Hatırlatıcılar">
        <div className="modal-heading">
          <div>
            <span className="section-kicker">
              {lang === 'en' ? 'DAILY REMINDER' : 'GÜNLÜK HATIRLATICI'}
            </span>
            <h2>{lang === 'en' ? 'Notifications' : 'Bildirim Ayarları'}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <form onSubmit={(e) => void handleSave(e)}>
          <label className="reminder-toggle">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>
              {lang === 'en'
                ? 'Enable daily browser reminder'
                : 'Günlük tarayıcı hatırlatıcısını aç'}
            </span>
          </label>
          <label className="field-label target-label" htmlFor="reminder-time">
            {lang === 'en' ? 'Reminder time' : 'Hatırlatma saati'}
          </label>
          <input
            id="reminder-time"
            type="time"
            className="text-field"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          {status && <p className="inline-notice">{status}</p>}
          <div className="modal-actions-row">
            <button type="button" className="ghost-pill" onClick={() => void sendTest()}>
              <Icon name="bell" size={14} /> {lang === 'en' ? 'Test' : 'Test Et'}
            </button>
            <button type="submit" className="primary-button">
              {lang === 'en' ? 'Save' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
