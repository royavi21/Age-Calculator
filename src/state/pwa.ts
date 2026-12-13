import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallEvent | null = null;
let installed = false;
let updateReady = false;
let offlineReady = false;
let update: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();
let version = 0;
const emit = () => { version++; listeners.forEach((l) => l()); };

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Call once, before React renders, so the install event is never missed. */
export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; emit(); });
  window.addEventListener('appinstalled', () => { installed = true; deferred = null; emit(); });
  update = registerSW({
    onNeedRefresh() { updateReady = true; emit(); },
    onOfflineReady() { offlineReady = true; emit(); },
  });
  window.addEventListener('online', emit);
  window.addEventListener('offline', emit);
}

export async function promptInstall() {
  if (!deferred) return;
  const event = deferred;
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === 'accepted') installed = true;
  deferred = null;
  emit();
}

export function usePwa() {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version);
  return {
    canPrompt: deferred !== null,
    installed: installed || isStandalone(),
    ios: isIOS(),
    online: navigator.onLine,
    updateReady,
    offlineReady,
    applyUpdate: () => void update?.(true),
  };
}
