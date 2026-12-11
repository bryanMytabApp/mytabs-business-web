/**
 * Telemetry (page views, errors, timing, anonymous session id) only runs after the visitor chose "Accept all"
 * in the cookie banner. "Necessary only" or no answer yet means nothing is sent; changing to "necessary" stops it.
 */
import { startTelemetryWithConsent } from './consentGate';
import { CONSENT_COOKIE, CONSENT_CHANGE_EVENT } from '../theme/cookies';

const setConsent = (v) => { document.cookie = v ? `${CONSENT_COOKIE}=${v}; Path=/` : `${CONSENT_COOKIE}=; Max-Age=0; Path=/`; };

describe('telemetry consent gate', () => {
  let api;
  beforeEach(() => { setConsent(null); api = { init: jest.fn(), stop: jest.fn() }; });
  afterEach(() => setConsent(null));

  it('does not start with no answer yet', () => {
    startTelemetryWithConsent(api);
    expect(api.init).not.toHaveBeenCalled();
  });

  it('does not start when the visitor chose necessary only', () => {
    setConsent('necessary');
    startTelemetryWithConsent(api);
    expect(api.init).not.toHaveBeenCalled();
  });

  it('starts at load when the visitor already accepted all', () => {
    setConsent('all');
    startTelemetryWithConsent(api);
    expect(api.init).toHaveBeenCalledTimes(1);
  });

  it('starts when the visitor accepts all later, and only once', () => {
    startTelemetryWithConsent(api);
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: 'all' }));
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: 'all' }));
    expect(api.init).toHaveBeenCalledTimes(1);
  });

  it('stops when the visitor changes to necessary only', () => {
    setConsent('all');
    startTelemetryWithConsent(api);
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: 'necessary' }));
    expect(api.stop).toHaveBeenCalledTimes(1);
  });
});
