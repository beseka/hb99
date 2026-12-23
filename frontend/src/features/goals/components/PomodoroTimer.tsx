import { useEffect, useRef, useState } from 'react';
import type { Language } from '../../../domain/goal';
import { Icon } from '../../../shared/ui/Icon';

const PRESETS = [15, 25, 50];

export function PomodoroTimer({
  language,
  onLogSeconds,
  onEngagedChange,
}: {
  language: Language;
  onLogSeconds: (seconds: number) => void;
  onEngagedChange: (engaged: boolean) => void;
}) {
  const [preset, setPreset] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const deadline = useRef(0);
  const elapsed = preset * 60 - secondsLeft;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) setRunning(false);
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  const reset = () => {
    setRunning(false);
    setSecondsLeft(preset * 60);
    onEngagedChange(false);
  };

  const save = () => {
    if (elapsed <= 0) return;
    setRunning(false);
    onLogSeconds(elapsed);
    setSecondsLeft(preset * 60);
    onEngagedChange(false);
  };

  return (
    <div className="pomodoro-box pomodoro-large">
      <div className="pomodoro-head">
        <span><Icon name="timer" size={17} /> Pomodoro</span>
        <small>{language === 'en' ? 'Focus session' : 'Odak oturumu'}</small>
      </div>
      <div className="pomodoro-presets">
        {PRESETS.map((value) => (
          <button
            key={value}
            type="button"
            className={preset === value ? 'is-active' : ''}
            disabled={elapsed > 0 || running}
            onClick={() => { setPreset(value); setSecondsLeft(value * 60); }}
          >
            {value} dk
          </button>
        ))}
      </div>
      <div className="pomodoro-clock" role="timer" aria-live="off">{minutes}:{seconds}</div>
      {secondsLeft === 0 && (
        <p className="pomodoro-ready">{language === 'en' ? 'Session ended. Save the work when ready.' : 'Süre doldu. Çalışmanı kaydedebilirsin.'}</p>
      )}
      <div className="pomodoro-actions">
        <button
          type="button"
          className="pomodoro-primary"
          disabled={secondsLeft === 0}
          onClick={() => {
            if (running) {
              setSecondsLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
              setRunning(false);
            } else {
              deadline.current = Date.now() + secondsLeft * 1000;
              setRunning(true);
              onEngagedChange(true);
            }
          }}
        >
          {running ? (language === 'en' ? 'Pause' : 'Duraklat') : elapsed > 0 ? (language === 'en' ? 'Continue' : 'Devam et') : (language === 'en' ? 'Start' : 'Başlat')}
        </button>
        <button type="button" onClick={reset}>{language === 'en' ? 'Reset' : 'Sıfırla'}</button>
        <button type="button" className="pomodoro-save" disabled={elapsed <= 0} onClick={save}>
          {language === 'en' ? 'Save work' : 'Çalışmayı kaydet'}
        </button>
      </div>
    </div>
  );
}
