import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb); };

/** Hash routes work on any static host and offline, with real back-button support. */
export const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1) || '/');
export const navigate = (to: string) => { location.hash = to; };
