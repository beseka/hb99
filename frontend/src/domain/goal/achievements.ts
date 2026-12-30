import { AREAS } from './areas';
import {
  areaProgress,
  chartLongestStreak,
  chartProgress,
  completedHabits,
  dailyActivityMap,
  definedHabits,
} from './progress';
import type { Chart, Language } from './types';

export type Badge = {
  id: string;
  icon: string;
  title: { tr: string; en: string };
  description: { tr: string; en: string };
  unlocked: boolean;
};

export function computeBadges(chart: Chart): Badge[] {
  const totalLogs = Object.values(dailyActivityMap(chart)).reduce((a, b) => a + b, 0);
  const bestStreak = chartLongestStreak(chart);
  const doneHabits = completedHabits(chart);
  const defined = definedHabits(chart);
  const completedAreas = AREAS.filter((a) => areaProgress(chart, a.key) >= 1).length;
  const overall = chartProgress(chart);

  return [
    {
      id: 'first-step',
      icon: '🌱',
      title: { tr: 'İlk Adım', en: 'First Step' },
      description: { tr: 'İlk alışkanlık kaydını ekle', en: 'Log your first habit' },
      unlocked: totalLogs >= 1,
    },
    {
      id: 'planner-16',
      icon: '🧭',
      title: { tr: 'Harita Mimarı', en: 'Map Architect' },
      description: { tr: 'En az 16 alışkanlık tanımla', en: 'Define at least 16 habits' },
      unlocked: defined >= 16,
    },
    {
      id: 'streak-7',
      icon: '🔥',
      title: { tr: '7 Gün Seri', en: '7-Day Streak' },
      description: { tr: '7 gün üst üste kayıt gir', en: 'Log habits 7 days in a row' },
      unlocked: bestStreak >= 7,
    },
    {
      id: 'streak-30',
      icon: '⚡',
      title: { tr: '30 Gün Seri', en: '30-Day Streak' },
      description: { tr: '30 gün üst üste istikrar', en: '30 consecutive active days' },
      unlocked: bestStreak >= 30,
    },
    {
      id: 'habit-100',
      icon: '🏅',
      title: { tr: 'İlk Tamamlanan', en: 'First Mastery' },
      description: { tr: 'Bir alışkanlığı %100 tamamla', en: 'Complete 1 habit 100%' },
      unlocked: doneHabits >= 1,
    },
    {
      id: 'area-bloom',
      icon: '🌸',
      title: { tr: 'Alan Çiçek Açtı', en: 'Area Bloom' },
      description: { tr: 'Bir küçük hedefte 8/8 yap', en: 'Complete all 8 habits in an area' },
      unlocked: completedAreas >= 1,
    },
    {
      id: 'halfway',
      icon: '⛰️',
      title: { tr: 'Yarı Yol', en: 'Halfway There' },
      description: { tr: 'Genel ilerlemede %50’ye ulaş', en: 'Reach 50% overall progress' },
      unlocked: overall >= 0.5,
    },
    {
      id: 'mandala-master',
      icon: '👑',
      title: { tr: 'Mandala Ustası', en: 'Mandala Master' },
      description: { tr: 'Tüm 64 alışkanlığı tamamla', en: 'Complete all 64 habits' },
      unlocked: overall >= 1,
    },
  ];
}

export const badgeLabel = (badge: Badge, lang: Language) => badge.title[lang];
