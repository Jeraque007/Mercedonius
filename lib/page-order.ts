/**
 * The order of the app's main pages. Back and Next on every page come from
 * this one list, so the buttons can never form a loop that skips a page.
 */
export const PAGE_ORDER = ['/', '/calendar', '/zodiac-ring', '/local-sky', '/my-sky'] as const;

export type MainPage = (typeof PAGE_ORDER)[number];

/** The page before this one (home for the first page). */
export function previousPage(page: MainPage): MainPage {
  return PAGE_ORDER[Math.max(0, PAGE_ORDER.indexOf(page) - 1)];
}

/** The page after this one. The last page leads home. */
export function nextPage(page: MainPage): MainPage {
  return PAGE_ORDER[(PAGE_ORDER.indexOf(page) + 1) % PAGE_ORDER.length];
}

/**
 * Apps installed before the start page changed still launch
 * /calendar?view=mercedonius. That exact address, with no reminder date and no
 * sign-in data after the #, means "app launch" and belongs on the home page.
 */
export function isOldAppLaunch(search: string, hash: string): boolean {
  return search === '?view=mercedonius' && hash === '';
}
