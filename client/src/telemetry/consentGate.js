// Starts telemetry only after the visitor chose "Accept all" in the cookie banner, and stops it if they
// later choose "Necessary only". With no answer yet, nothing is sent.
import { initTelemetry, destroyTelemetry } from './telemetry';
import { readConsent, CONSENT_CHANGE_EVENT } from '../theme/cookies';

export function startTelemetryWithConsent(api = { init: initTelemetry, stop: destroyTelemetry }) {
  let running = false;
  const start = () => { if (!running) { running = true; api.init(); } };
  const stop = () => { if (running) { running = false; api.stop(); } };

  if (readConsent() === 'all') start();

  const onChange = (e) => (e.detail === 'all' ? start() : stop());
  window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
}
