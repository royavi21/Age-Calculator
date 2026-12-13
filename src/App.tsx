import { CheckCircle2, CircleAlert, Cake, GitCompareArrows, House, Orbit, Settings as Cog, Users, WifiOff, Wrench } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useRoute } from './router';
import { usePwa } from './state/pwa';
import { useStore } from './state/store';
import { Button, cx } from './components/ui';
import { Home } from './pages/Home';
import { People } from './pages/People';
import { Compare } from './pages/Compare';
import { Planets } from './pages/Planets';
import { Tools } from './pages/Tools';
import { Settings } from './pages/Settings';

const NAV = [
  { path: '/', label: 'Home', long: 'Home', icon: House },
  { path: '/people', label: 'My Data', long: 'My Data', icon: Users },
  { path: '/compare', label: 'Compare', long: 'Compare', icon: GitCompareArrows },
  { path: '/planets', label: 'Planets', long: 'Planetary Age', icon: Orbit },
  { path: '/tools', label: 'Tools', long: 'Tools', icon: Wrench },
  { path: '/settings', label: 'Settings', long: 'Settings', icon: Cog },
];

export function App() {
  const route = useRoute();
  const { toasts, memoryOnly } = useStore();
  const pwa = usePwa();
  const section = '/' + (route.split('/')[1] ?? '');
  const current = NAV.find((n) => n.path === section) ?? NAV[0];
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    document.title = current.path === '/' ? 'Age Calculator' : `${current.long} · Age Calculator`;
    scrollTo(0, 0);
    if (first.current) first.current = false;
    else main.current?.focus({ preventScroll: true });
  }, [current]);

  const links = (mobile: boolean) => NAV.map(({ path, label, long, icon: Icon }) => (
    <a key={path} href={`#${path}`} className={cx(mobile ? 'tab' : 'side-link', path === current.path && 'active')} aria-current={path === current.path ? 'page' : undefined}>
      <Icon size={mobile ? 22 : 20} aria-hidden />
      <span>{mobile ? label : long}</span>
    </a>
  ));

  return (
    <div className="min-h-dvh md:flex">
      <button type="button" className="skip-link" onClick={() => main.current?.focus()}>Skip to main content</button>
      <aside className="sidebar">
        <p className="mb-6 flex items-center gap-3 px-3 font-semibold">
          <span className="grid size-9 place-items-center rounded-xl bg-accent text-on-accent"><Cake size={20} aria-hidden /></span>
          Age Calculator
        </p>
        <nav aria-label="Main" className="space-y-1">{links(false)}</nav>
      </aside>

      <main ref={main} tabIndex={-1} className="page">
        {!pwa.online && <p className="notice" role="status"><WifiOff size={16} aria-hidden /> You’re offline. Everything still works.</p>}
        {memoryOnly && <p className="notice !text-danger" role="alert"><CircleAlert size={16} aria-hidden /> Storage is blocked, so data will be lost on close. Leave private browsing to keep it.</p>}
        <div key={current.path} className="fade-in">
          {current.path === '/' && <Home />}
          {current.path === '/people' && <People />}
          {current.path === '/compare' && <Compare />}
          {current.path === '/planets' && <Planets />}
          {current.path === '/tools' && <Tools tab={route === '/tools/work' ? 'work' : 'dates'} />}
          {current.path === '/settings' && <Settings />}
        </div>
      </main>

      <nav aria-label="Main" className="tabbar">{links(true)}</nav>

      <Toaster>
        {pwa.updateReady && (
          <div className="toast">
            <span className="flex-1">A new version is ready.</span>
            <Button variant="primary" onClick={pwa.applyUpdate}>Update app</Button>
          </div>
        )}
        {toasts.map((t) => (
          <div key={t.id} className="toast" role={t.tone === 'error' ? 'alert' : 'status'}>
            {t.tone === 'error' ? <CircleAlert size={20} className="shrink-0 text-danger" aria-hidden /> : <CheckCircle2 size={20} className="shrink-0 text-accent" aria-hidden />}
            <span>{t.text}</span>
          </div>
        ))}
      </Toaster>
    </div>
  );
}

/** A manual popover sits in the top layer, so toasts stay visible above open sheets. */
function Toaster({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { toasts } = useStore();
  const pwa = usePwa();
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    try {
      if (el.matches(':popover-open')) el.hidePopover();
      if (toasts.length || pwa.updateReady) el.showPopover();
    } catch { /* older browsers keep the fixed-position fallback */ }
  }, [toasts, pwa.updateReady]);
  return <div ref={ref} popover="manual" className="toaster">{children}</div>;
}
