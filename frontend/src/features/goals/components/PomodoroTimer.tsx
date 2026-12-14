import { useEffect, useState } from 'react';
import type { Language } from '../../../domain/goal';
import { t } from '../../../shared/i18n';
import { Icon } from '../../../shared/ui/Icon';

const PRESETS = [15, 25, 50];

export function PomodoroTimer({
  language,
  totalMinutes,
  onLogMinutes,
}: {
  language: Language;
  totalMinutes: number;
  onLogMinutes: (minutes: number) => void;
}) {
  const [preset, setPreset] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          onLogMinutes(preset);
          return preset * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, preset, onLogMinutes]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const elapsedMin = Math.max(1, Math.round((preset * 60 - secondsLeft) / 60));

  return (
    <div className="pomodoro-box">
      <div className="pomodoro-head">
        <span>
          <Icon name="timer" size={14} /> {t(language, 'pomodoro')}
        </span>
        {totalMinutes > 0 && (
          <small>
            {totalMinutes} {language === 'en' ? 'min total' : 'dk toplam'}
          </small>
        )}
      </div>
      <div className="pomodoro-presets">
        {PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            className={preset === m ? 'is-active' : ''}
            onClick={() => {
              setRunning(false);
              setPreset(m);
              setSecondsLeft(m * 60);
            }}
          >
            {m} dk
          </button>
        ))}
      </div>
      <div className="pomodoro-clock">
        {mins}:{secs}
      </div>
      <div className="pomodoro-actions">
        <button type="button" className="pomodoro-primary" onClick={() => setRunning((r) => !r)}>
          {running ? t(language, 'pause') : t(language, 'start')}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(preset * 60);
          }}
        >
          {t(language, 'reset')}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            onLogMinutes(elapsedMin);
            setSecondsLeft(preset * 60);
          }}
        >
          +{elapsedMin} dk
        </button>
      </div>
    </div>
  );
}
