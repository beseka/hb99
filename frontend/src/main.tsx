import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/base.css';
import './styles/theme.css';
import './styles/components.css';
import './styles/enhancements.css';

createRoot(document.getElementById('app')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* Service worker registration is optional */
    });
  });
}
