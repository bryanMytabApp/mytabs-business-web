import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
// Fonts and icon fonts are served from our own build (no Google or CDN requests).
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/400-italic.css';
import '@fontsource/nunito/500.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/700.css';
import 'material-icons/iconfont/material-icons.css';
import 'material-symbols/outlined.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { startTelemetryWithConsent } from './telemetry/consentGate';

// Start the batched telemetry SDK (app='keeptabs') only after the visitor accepts all cookies in the
// banner (GDPR); it stops again if they switch to necessary-only. Safe no-op until emitter credentials exist.
startTelemetryWithConsent();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
