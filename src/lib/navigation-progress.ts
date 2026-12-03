export const FRONT_STORE_NAVIGATION_START_EVENT = 'elavin:front-store-navigation-start';

export function startFrontStoreNavigation(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FRONT_STORE_NAVIGATION_START_EVENT));
  }
}

export function navigateWithProgress(navigate: () => void): void {
  startFrontStoreNavigation();
  navigate();
}
