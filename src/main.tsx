import {lazy, StrictMode, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import type {LegalRoute} from './components/PublicLegalPage';

// Páginas que o Google e as lojas abrem direto pelo endereço: /termos, /privacidade…
const PublicLegalPage = lazy(() => import('./components/PublicLegalPage'));
const PAGINAS: LegalRoute[] = ['termos', 'privacidade', 'cookies', 'pagamentos-creditos', 'reembolso', 'responsabilidade', 'lgpd', 'contato'];
const pagina = PAGINAS.find((p) => window.location.pathname.replace(/\/+$/, '') === `/${p}`);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {pagina
      ? <Suspense fallback={null}><PublicLegalPage route={pagina} onNavigateHome={() => window.location.assign('/')} /></Suspense>
      : <App />}
  </StrictMode>,
);
