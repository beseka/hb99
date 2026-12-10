import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/base.css';
import './styles/theme.css';
import './styles/components.css';

createRoot(document.getElementById('app')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
