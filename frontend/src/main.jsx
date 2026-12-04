import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { isAuthConfigured } from './auth/supabase';

async function bootstrap() {
  if (!isAuthConfigured()) {
    try {
      const response = await fetch('/api/v1/operations/public-config', { signal: AbortSignal.timeout(5000), credentials: 'omit' });
      if (response.ok) window.__DEPTRUST_PUBLIC_CONFIG__ = await response.json();
    } catch { /* The existing configuration-required screen remains available. */ }
  }
  createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
  );
}
void bootstrap();
