import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { useAuthStore } from './stores/authStore';
import { TEST_HARNESS_ENABLED } from './config/testHarness';

// Phase 17: bootstrap auth listener (no login UI until Phase 19)
useAuthStore.getState().initAuth();

if (TEST_HARNESS_ENABLED && new URLSearchParams(window.location.search).has('authTests')) {
  import('./tests/authTests').then(({ runAuthTests }) => {
    runAuthTests().catch((err) => console.error(err));
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
