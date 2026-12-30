import type { AreaKey } from '../../domain/goal';

export type Selection =
  | { kind: 'main' }
  | { kind: 'area'; area: AreaKey }
  | { kind: 'habit'; area: AreaKey; index: number };
