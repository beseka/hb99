import { RING_POSITIONS } from './areas';
import { emptyHabit, habitId } from './progress';
import type { AreaKey, Chart, Habit } from './types';

export type ChartTemplate = {
  id: string;
  icon: string;
  name: { tr: string; en: string };
  description: { tr: string; en: string };
  defaultTitle: { tr: string; en: string };
  areaNames?: Partial<Record<AreaKey, string>>;
  habits?: Partial<Record<AreaKey, Array<{ title: string; target: number; emoji?: string; unit?: string }>>>;
};

export const CHART_TEMPLATES: ChartTemplate[] = [
  {
    id: 'blank',
    icon: '📄',
    name: { tr: 'Boş Mandala', en: 'Blank Mandala' },
    description: { tr: 'Sıfırdan kendi 64 alışkanlığını kur', en: 'Build your 64 habits from scratch' },
    defaultTitle: { tr: '2027 Ana Hedef', en: '2027 Main Goal' },
  },
  {
    id: 'healthy-life',
    icon: '🌿',
    name: { tr: 'Sağlıklı Yaşam', en: 'Healthy Living' },
    description: { tr: 'Uyku, spor, beslenme ve zihin dengesi', en: 'Sleep, exercise, nutrition & mindfulness' },
    defaultTitle: { tr: 'Enerjik ve Sağlıklı Yaşam', en: 'Energetic & Healthy Life' },
    areaNames: {
      health: 'Hareket',
      life: 'Uyku & Rutin',
      growth: 'Zihin',
      learning: 'Beslenme',
    },
    habits: {
      health: [
        { title: '10.000 adım yürüyüş', target: 150, emoji: '🚶', unit: 'adım' },
        { title: '30 dk kuvvet antrenmanı', target: 100, emoji: '🏋️', unit: 'dk' },
        { title: 'Sabah esneme rutini', target: 200, emoji: '🧘', unit: 'dk' },
        { title: 'Haftalık koşu / kardiyo', target: 52, emoji: '🏃', unit: 'km' },
      ],
      learning: [
        { title: '2.5 litre su iç', target: 300, emoji: '💧', unit: 'L' },
        { title: 'Şekersiz gün', target: 120, emoji: '🥗' },
        { title: 'Evde sağlıklı yemek pişir', target: 150, emoji: '🍳' },
      ],
      life: [
        { title: '23:30 öncesi uyku', target: 200, emoji: '🌙' },
        { title: 'Yatmadan 1 saat ekransız', target: 180, emoji: '📵' },
      ],
      growth: [
        { title: '10 dk meditasyon', target: 150, emoji: '🧠', unit: 'dk' },
        { title: 'Günlük şükran notu', target: 200, emoji: '📓' },
      ],
    },
  },
  {
    id: 'developer-career',
    icon: '💻',
    name: { tr: 'Yazılımcı Kariyeri', en: 'Developer Career' },
    description: { tr: 'Kod pratiği, sistem tasarımı, portföy ve ağ', en: 'Coding practice, system design, portfolio & network' },
    defaultTitle: { tr: 'Senior Mühendis Olmak', en: 'Become a Senior Engineer' },
    habits: {
      learning: [
        { title: 'Algoritma / LeetCode çöz', target: 100, emoji: '🧩', unit: 'soru' },
        { title: 'Teknik kitap 20 sayfa oku', target: 120, emoji: '📚', unit: 'sayfa' },
        { title: 'Sistem tasarımı makalesi', target: 52, emoji: '🏗️' },
      ],
      projects: [
        { title: 'Açık kaynak / yan proje commit', target: 150, emoji: '🚀' },
        { title: 'Teknik blog yazısı yayınla', target: 24, emoji: '✍️' },
        { title: 'Portföy projesini canlıya al', target: 4, emoji: '🌐' },
      ],
      career: [
        { title: 'İngilizce konuşma pratiği', target: 100, emoji: '🗣️', unit: 'dk' },
        { title: 'Mock mülakat / CV güncelle', target: 12, emoji: '🎯' },
      ],
      relationships: [
        { title: 'Topluluk / meetup katılımı', target: 12, emoji: '🤝' },
      ],
    },
  },
  {
    id: 'student-success',
    icon: '🎓',
    name: { tr: 'Öğrenci Başarısı', en: 'Student Success' },
    description: { tr: 'Düzenli ders, tekrar, dil ve sınav disiplini', en: 'Consistent study, review, language & exam prep' },
    defaultTitle: { tr: 'Akademik Başarı Yılı', en: 'Academic Success Year' },
    habits: {
      learning: [
        { title: '2 Pomodoro derin çalışma', target: 200, emoji: '⏱️', unit: 'dk' },
        { title: 'Günlük ders tekrarı', target: 180, emoji: '📝' },
        { title: 'Deneme / test çözümü', target: 60, emoji: '📊' },
        { title: 'Yabancı dil 15 kelime', target: 200, emoji: '🌍', unit: 'kelime' },
      ],
      health: [
        { title: 'Düzenli 8 saat uyku', target: 220, emoji: '😴' },
        { title: 'Haftada 3 gün spor', target: 100, emoji: '⚡' },
      ],
      projects: [
        { title: 'Dönem projesi ilerletme', target: 40, emoji: '🔬' },
      ],
      life: [
        { title: 'Haftalık planlama yap', target: 52, emoji: '📅' },
      ],
    },
  },
];

export function buildChartFromTemplate(
  templateId: string,
  title: string,
  year: number,
): Chart {
  const template = CHART_TEMPLATES.find((t) => t.id === templateId) || CHART_TEMPLATES[0];
  const goals: Record<string, Habit> = {};
  if (template.habits) {
    for (const [areaKey, list] of Object.entries(template.habits) as [
      AreaKey,
      Array<{ title: string; target: number; emoji?: string; unit?: string }>,
    ][]) {
      list.slice(0, 8).forEach((item, i) => {
        const index = RING_POSITIONS[i];
        goals[habitId(areaKey, index)] = {
          ...emptyHabit(),
          title: item.title,
          target: item.target,
          emoji: item.emoji,
          unit: item.unit,
        };
      });
    }
  }
  return {
    title,
    year,
    goals,
    areaNames: { ...(template.areaNames || {}) },
    areaColors: {},
    reviews: [],
  };
}
