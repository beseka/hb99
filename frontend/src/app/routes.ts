export type View = 'charts' | 'plan' | 'today' | 'pomodoro' | 'review' | 'share';

export type RouteInfo = {
  view: View;
  chartId?: string;
  shareToken?: string;
};

export function routeFromHash(hash = location.hash): RouteInfo {
  const clean = hash.replace(/^#/, '');
  if (clean.startsWith('/share')) {
    const queryIndex = clean.indexOf('?');
    const params = new URLSearchParams(queryIndex >= 0 ? clean.slice(queryIndex + 1) : '');
    return { view: 'share', shareToken: params.get('data') || undefined };
  }
  if (clean.startsWith('/plan/')) {
    return { view: 'plan', chartId: decodeURIComponent(clean.slice('/plan/'.length)) };
  }
  if (clean === '/plan') return { view: 'plan' };
  if (clean === '/today') return { view: 'today' };
  if (clean === '/pomodoro') return { view: 'pomodoro' };
  if (clean === '/review') return { view: 'review' };
  return { view: 'charts' };
}

export const viewFromHash = (): View => routeFromHash().view;
