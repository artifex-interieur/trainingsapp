import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

/** Haalt de bestanden van deze pagina opnieuw op via de service worker, zodat ze
 *  al na het eerste bezoek in de offline-cache staan. */
function warmOfflineCache() {
  document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src], link[rel="stylesheet"]').forEach((el) => {
    const url = 'src' in el && el.src ? el.src : (el as HTMLLinkElement).href;
    if (url && url.startsWith(location.origin)) void fetch(url).catch(() => undefined);
  });
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
      .then(() => {
        if (navigator.serviceWorker.controller) warmOfflineCache();
        else navigator.serviceWorker.addEventListener('controllerchange', warmOfflineCache, { once: true });
      })
      .catch(() => { /* geen offline-modus beschikbaar; de app werkt gewoon online */ });
  });
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
