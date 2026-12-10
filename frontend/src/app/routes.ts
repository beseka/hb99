export type View = 'charts' | 'plan';
export const viewFromHash = (): View => (location.hash === '#/plan' ? 'plan' : 'charts');
