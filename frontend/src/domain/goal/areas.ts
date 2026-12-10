import type { Area, AreaKey } from './types';

export const AREAS: Area[] = [
  {
    key: 'learning',
    name: 'Öğrenme',
    color: '#586e74',
    tint: '#e8ebea',
    edge: '#c8ceca',
    position: 0,
  },
  {
    key: 'health',
    name: 'Sağlık',
    color: '#5d705f',
    tint: '#e9eae4',
    edge: '#cbd0c4',
    position: 1,
  },
  {
    key: 'career',
    name: 'Kariyer',
    color: '#795f54',
    tint: '#ece6e0',
    edge: '#d4c9bf',
    position: 2,
  },
  {
    key: 'finance',
    name: 'Finans',
    color: '#796a4c',
    tint: '#ece9df',
    edge: '#d4cbb8',
    position: 3,
  },
  {
    key: 'projects',
    name: 'Projeler',
    color: '#675f73',
    tint: '#ebe8eb',
    edge: '#cfccd1',
    position: 5,
  },
  {
    key: 'relationships',
    name: 'İlişkiler',
    color: '#7d6268',
    tint: '#eee7e6',
    edge: '#d8c8c7',
    position: 6,
  },
  { key: 'life', name: 'Yaşam', color: '#736453', tint: '#ebe7e1', edge: '#d2c9bf', position: 7 },
  {
    key: 'growth',
    name: 'Gelişim',
    color: '#556f67',
    tint: '#e7ebe8',
    edge: '#c5d0c9',
    position: 8,
  },
];

export const RING_POSITIONS = [0, 1, 2, 3, 5, 6, 7, 8] as const;

export const areaByKey = (key: AreaKey): Area => AREAS.find((area) => area.key === key)!;
