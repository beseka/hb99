import type { Area, AreaKey } from './types';

export const AREAS: Area[] = [
  {
    key: 'learning',
    name: 'Öğrenme',
    color: '#52758a',
    tint: '#e8eff2',
    edge: '#c9d9df',
    position: 0,
  },
  {
    key: 'health',
    name: 'Sağlık',
    color: '#5e8066',
    tint: '#eaf1e9',
    edge: '#cddccc',
    position: 1,
  },
  {
    key: 'career',
    name: 'Kariyer',
    color: '#a06d55',
    tint: '#f4ece7',
    edge: '#e1cfc4',
    position: 2,
  },
  {
    key: 'finance',
    name: 'Finans',
    color: '#987848',
    tint: '#f3efe3',
    edge: '#dfd3b7',
    position: 3,
  },
  {
    key: 'projects',
    name: 'Projeler',
    color: '#796b96',
    tint: '#f0edf5',
    edge: '#d7d0e2',
    position: 5,
  },
  {
    key: 'relationships',
    name: 'İlişkiler',
    color: '#a46b7b',
    tint: '#f5ebee',
    edge: '#e2cdd3',
    position: 6,
  },
  { key: 'life', name: 'Yaşam', color: '#8b7757', tint: '#f1ede5', edge: '#dbd1c0', position: 7 },
  {
    key: 'growth',
    name: 'Gelişim',
    color: '#4f8378',
    tint: '#e8f1ee',
    edge: '#c9ddd6',
    position: 8,
  },
];

export const RING_POSITIONS = [0, 1, 2, 3, 5, 6, 7, 8] as const;

export const areaByKey = (key: AreaKey): Area => AREAS.find((area) => area.key === key)!;
