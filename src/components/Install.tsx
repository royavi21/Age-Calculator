import { Download, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react';
import { useState } from 'react';
import { promptInstall, usePwa } from '../state/pwa';
import { Button, IconButton, Sheet } from './ui';

const IOS_STEPS = [
  { icon: Share, text: 'Open this page in Safari and tap the Share button (square with an arrow).' },
  { icon: SquarePlus, text: 'Scroll down and tap “Add to Home Screen”.' },
  { icon: Download, text: 'Tap “Add”. Open the app from its new Home Screen icon.' },
];
const ANDROID_STEPS = [
  { icon: EllipsisVertical, text: 'In Chrome, open the ⋮ menu.' },
  { icon: SquarePlus, text: 'Tap “Install app” or “Add to Home screen”.' },
  { icon: Download, text: 'Confirm with “Install”.' },
];

export function InstallHelp({ onClose }: { onClose: () => void }) {
  const { ios } = usePwa();
  return (
    <Sheet title={ios ? 'Install on iPhone or iPad' : 'Install this app'} onClose={onClose}>
      <ol className="space-y-4">
        {(ios ? IOS_STEPS : ANDROID_STEPS).map(({ icon: Icon, text }, i) => (
          <li key={i} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={20} aria-hidden /></span>
            <span><span className="sr-only">Step {i + 1}: </span>{text}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted">
        {ios
          ? 'iOS keeps the Home Screen app’s data separate from Safari. Install first, then add birthdays, or move them with Backup and Restore.'
          : 'On a computer, use the install icon in the address bar of Chrome or Edge. Safari on Mac offers File → Add to Dock.'}
      </p>
    </Sheet>
  );
}

const DISMISSED = 'install-dismissed';

export function InstallBanner() {
  const { canPrompt, installed, ios } = usePwa();
  const [help, setHelp] = useState(false);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(DISMISSED) === '1'; } catch { return false; } });
  if (installed || hidden || (!canPrompt && !ios)) return help ? <InstallHelp onClose={() => setHelp(false)} /> : null;
  return (
    <div className="card mb-4 flex items-center gap-3 !p-3" data-testid="install-banner">
      <img src="./icons/icon-192.png" alt="" className="size-11 rounded-xl" />
      <p className="min-w-0 flex-1 text-sm"><span className="block font-semibold">Install the app</span><span className="text-muted">Opens full screen and works offline</span></p>
      <Button variant="primary" onClick={() => (canPrompt ? void promptInstall() : setHelp(true))}>{canPrompt ? 'Install' : 'Show steps'}</Button>
      <IconButton icon={X} label="Dismiss install message" onClick={() => { setHidden(true); try { localStorage.setItem(DISMISSED, '1'); } catch { /* ignore */ } }} />
      {help && <InstallHelp onClose={() => setHelp(false)} />}
    </div>
  );
}
