import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './state/store';
import { initPwa } from './state/pwa';
import './index.css';

initPwa();

const Loading = () => (
  <div className="page" role="status" aria-label="Loading your data">
    <div className="skeleton mb-6 h-10 w-56" />
    <div className="skeleton mb-4 h-32" />
    <div className="skeleton h-64" />
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider fallback={<Loading />}>
      <App />
    </StoreProvider>
  </StrictMode>,
);
