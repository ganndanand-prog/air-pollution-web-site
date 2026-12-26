import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { testConnection } from './firebase.ts';
import './index.css';

// Tier 1 Google Maps Platform quota & auth failure listener
let sawSpecificMapsConfigError = false;
(window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => {
  if (sawSpecificMapsConfigError) return;
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args
    .map((a) => {
      try {
        return String(a);
      } catch {
        return '';
      }
    })
    .join(' ');
  if (
    msg.includes('RefererNotAllowedMapError') ||
    msg.includes('InvalidKeyMapError') ||
    msg.includes('ApiNotActivatedMapError') ||
    msg.includes('BillingNotEnabledMapError')
  ) {
    sawSpecificMapsConfigError = true;
    const reason = msg.includes('RefererNotAllowedMapError')
      ? 'referer'
      : msg.includes('ApiNotActivatedMapError')
      ? 'api-disabled'
      : msg.includes('BillingNotEnabledMapError')
      ? 'billing'
      : 'invalid-key';
    window.dispatchEvent(new CustomEvent('gmp-config-error', { detail: { reason } }));
    return;
  }
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

testConnection();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration failure on unsupported/restricted environments
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

