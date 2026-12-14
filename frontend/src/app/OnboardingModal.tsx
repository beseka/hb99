import { useState } from 'react';
import type { Language } from '../domain/goal';
import { Icon } from '../shared/ui/Icon';

const STEPS = {
  tr: [
    {
      emoji: '🧭',
      title: '9×9 Mandala Planı',
      body: 'Ortada 1 ana hedefin, etrafında 8 küçük hedefin ve her birinin çevresinde 8 alışkanlığın (toplam 64 alışkanlık) yer alır.',
    },
    {
      emoji: '🔍',
      title: 'Odaklan ve Düzenle',
      body: 'Bir küçük hedefe basarak 3×3 odak görünümüne geçebilir, alışkanlıkları sürükle-bırak ile yer değiştirebilirsin.',
    },
    {
      emoji: '🔥',
      title: 'Her Gün Tek Adım',
      body: 'Bugün ekranından günlük alışkanlıklarını tek tıkla işaretle, serini (streak) koru ve ısı haritasında ilerlemeni izle.',
    },
  ],
  en: [
    {
      emoji: '🧭',
      title: '9×9 Mandala Grid',
      body: '1 main goal in the center, 8 sub-goals around it, and 8 habits around each sub-goal (64 habits total).',
    },
    {
      emoji: '🔍',
      title: 'Focus & Customize',
      body: 'Click any sub-goal to zoom into its 3×3 view, drag-and-drop habits to rearrange, and customize area colors.',
    },
    {
      emoji: '🔥',
      title: 'Daily Momentum',
      body: 'Use the Today view for one-click check-ins, build streaks, run Pomodoro sessions, and review your heatmap.',
    },
  ],
};

export function OnboardingModal({
  language,
  onDone,
}: {
  language: Language;
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const items = STEPS[language];
  const current = items[step];

  return (
    <>
      <div className="modal-shade" onClick={onDone} />
      <div className="chart-modal onboarding-modal" role="dialog" aria-modal="true">
        <div className="onboarding-emoji">{current.emoji}</div>
        <span className="section-kicker">
          {step + 1} / {items.length}
        </span>
        <h2>{current.title}</h2>
        <p className="onboarding-body">{current.body}</p>
        <div className="modal-actions-row">
          <button type="button" className="ghost-pill" onClick={onDone}>
            {language === 'en' ? 'Skip' : 'Atla'}
          </button>
          {step < items.length - 1 ? (
            <button type="button" className="primary-button" onClick={() => setStep((s) => s + 1)}>
              {language === 'en' ? 'Next' : 'İleri'} <Icon name="arrow" size={16} />
            </button>
          ) : (
            <button type="button" className="primary-button" onClick={onDone}>
              {language === 'en' ? "Let's start" : 'Başlayalım'} <Icon name="check" size={16} />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
