import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Box,
  Typography,
  Button,
  Chip,
  Alert,
  CircularProgress,
  useMediaQuery,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Tooltip,
} from '@mui/material';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  loadConnectAndInitialize,
  ConnectComponentsProvider,
  ConnectAccountOnboarding,
} from '../../../utils/stripeConnect';
import SettingsCard from '../components/SettingsCard';
import {
  getPayoutStatus,
  createPayoutAccountSession,
  resetPayouts,
  getPayoutHistory,
  listEventPayouts,
} from '../../../services/paymentService';
import { getBusiness } from '../../../services/businessService';
import { parseJwt } from '../../../utils/common';
import { toast } from 'react-toastify';

/**
 * Payouts & Banking (self-serve, Req 10) — EMBEDDED onboarding.
 *
 * Lets an organizer connect a bank account to RECEIVE revenue (ticket payouts, raffles,
 * and any other payout use case share the SAME connected account). Onboarding is
 * EMBEDDED via Stripe Connect components — the organizer completes bank/KYC inline on
 * keeptabs.app (no redirect to Stripe). Stripe still collects the sensitive data inside
 * the component, so the platform never handles raw bank data. The platform fee is
 * admin-negotiated and never shown/edited here (Req 10.6).
 */

const STATUS_META = {
  none: {
    chipLabel: 'Not set up',
    chipBg: '#F3F4F6',
    chipColor: '#6B7280',
    nextStep: 'Setup takes just a few minutes. You\'ll verify your identity and add a bank account so revenue can be paid out to you.',
    cta: 'Set up payouts',
  },
  onboarding: {
    chipLabel: 'Setup incomplete',
    chipBg: '#FEF3C7',
    chipColor: '#D97706',
    nextStep: 'Your payout setup is incomplete. Finish verification to start receiving payouts.',
    cta: 'Finish setup',
  },
  restricted: {
    chipLabel: 'Action needed',
    chipBg: '#FEE2E2',
    chipColor: '#DC2626',
    nextStep: 'Stripe needs more information before you can receive payouts. Resolve the required items to continue.',
    cta: 'Resolve requirements',
  },
  enabled: {
    chipLabel: 'Payouts active',
    chipBg: '#ECFDF5',
    chipColor: '#059669',
    nextStep: 'Your bank account is connected and payouts are active. Revenue is paid out on your Stripe payout schedule.',
    cta: 'Update payout details',
  },
};

// Per-event payout status → chip presentation (reuses the STATUS_META chip styling
// conventions above). `pending`/`held` read as "Held" (funds under Tabs' control until
// the release date); `released` is paid out; `on-hold` is an Administrative_Hold;
// `failed` needs attention; `skipped` had nothing to pay.
const EVENT_STATUS_META = {
  pending: { label: 'Held', bg: '#FEF3C7', color: '#D97706' },
  held: { label: 'Held', bg: '#FEF3C7', color: '#D97706' },
  released: { label: 'Released', bg: '#ECFDF5', color: '#059669' },
  'on-hold': { label: 'On hold', bg: '#FEE2E2', color: '#DC2626' },
  failed: { label: 'Action needed', bg: '#FEE2E2', color: '#DC2626' },
  skipped: { label: 'Skipped', bg: '#F3F4F6', color: '#6B7280' },
};

// Net shown per row: pending/held funds are still held; released funds are the amount
// actually paid out. Everything else falls back to whichever amount is present.
const netCentsForEvent = (ev) => {
  const status = ev?.payoutStatus;
  if (status === 'pending' || status === 'held') return ev?.heldAmountCents || 0;
  if (status === 'released') return ev?.releasedAmountCents || 0;
  return ev?.releasedAmountCents || ev?.heldAmountCents || 0;
};

// Cents (integer minor units) → "$1,234.56". Payout amounts are always cents.
const formatCents = (cents, currency = 'usd') => {
  const n = Number.isFinite(cents) ? cents : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: (currency || 'usd').toUpperCase(),
    }).format(n / 100);
  } catch {
    return `$${(n / 100).toFixed(2)}`;
  }
};

const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString();
};

const PayoutsSection = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [starting, setStarting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [history, setHistory] = useState(null); // { summary, rows } — journal-derived
  // Tabbed layout: existing content lives under "banking"; "by-event" is the new
  // per-event payout view. Banking is the default so the Connect onboarding state is
  // never disturbed by tab switches.
  const [activeTab, setActiveTab] = useState('banking');
  const [eventPayouts, setEventPayouts] = useState(null); // { events: [...] }
  const [eventPayoutsLoading, setEventPayoutsLoading] = useState(false);
  const [eventPayoutsError, setEventPayoutsError] = useState(false);
  const eventPayoutsFetchedRef = useRef(false); // fetch once on first visit to the tab
  // Below this width the two columns stack (status card drops below the Connect content).
  const isNarrow = useMediaQuery('(max-width:900px)');
  // The ConnectJS instance is created once we have an account session; mounting the
  // provider renders the embedded onboarding component inline.
  const [connectInstance, setConnectInstance] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const sessionRef = useRef(null); // cache the resolved session for fetchClientSecret
  // The SPECIFIC selected business _id. Payout endpoints require this exact id (the
  // backend never guesses which business when an owner has several).
  const businessIdRef = useRef(null);

  // Resolve the concrete business _id for the currently-selected business. The
  // X-Business-Id header (set from the switcher) tells the backend which business to
  // return; getBusiness responds with that business record including its real _id.
  const resolveBusinessId = useCallback(async () => {
    if (businessIdRef.current) return businessIdRef.current;
    const userId =
      parseJwt(localStorage.getItem('idToken')) ||
      localStorage.getItem('username');
    const res = await getBusiness(userId);
    const biz = res?.data || res;
    const id = biz && biz._id ? biz._id : null;
    businessIdRef.current = id;
    return id;
  }, []);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const businessId = await resolveBusinessId();
      if (!businessId) {
        // No specific business resolved yet — treat as not set up (no guess).
        setStatus({ status: 'none' });
        return;
      }
      const data = await getPayoutStatus(businessId);
      setStatus(data || { status: 'none' });
    } catch (err) {
      // 400 (no business) / 404 (unknown) → show "not set up", not an error banner.
      const code = err?.response?.status;
      if (code === 404 || code === 400) {
        setStatus({ status: 'none' });
      } else {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }, [resolveBusinessId]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Once payouts are active, load the journal-derived history (summary + rows). Only
  // fetched when enabled — there's nothing to show before the first sale.
  useEffect(() => {
    if (status?.status !== 'enabled') return;
    let cancelled = false;
    (async () => {
      try {
        const businessId = await resolveBusinessId();
        const data = await getPayoutHistory(businessId);
        if (!cancelled) setHistory(data || { summary: null, rows: [] });
      } catch (err) {
        // History is non-critical; leave it null (section just won't render).
        if (!cancelled) setHistory({ summary: null, rows: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status?.status, resolveBusinessId]);

  // Load the per-event payout list the first time the "Payouts by Event" tab is opened
  // (scoped to the selected business). Fetched on tab-select rather than on mount so the
  // Banking tab stays lightweight; refetch is not needed for a smoke view.
  useEffect(() => {
    if (activeTab !== 'by-event' || eventPayoutsFetchedRef.current) return;
    eventPayoutsFetchedRef.current = true;
    let cancelled = false;
    (async () => {
      setEventPayoutsLoading(true);
      setEventPayoutsError(false);
      try {
        const businessId = await resolveBusinessId();
        const data = await listEventPayouts(businessId);
        if (!cancelled) setEventPayouts(data || { events: [] });
      } catch (err) {
        if (!cancelled) {
          setEventPayouts({ events: [] });
          setEventPayoutsError(true);
        }
      } finally {
        if (!cancelled) setEventPayoutsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, resolveBusinessId]);

  // Begin embedded onboarding: fetch an account session, init ConnectJS, mount inline.
  const handleStartOnboarding = async () => {
    setStarting(true);
    try {
      const businessId = await resolveBusinessId();
      if (!businessId) {
        toast.error('Select a business first, then set up payouts.');
        setStarting(false);
        return;
      }
      const session = await createPayoutAccountSession(businessId);
      if (!session?.clientSecret || !session?.publishableKey) {
        toast.error('Could not start payout setup. Please try again.');
        setStarting(false);
        return;
      }
      sessionRef.current = session;

      // ConnectJS calls fetchClientSecret on init and on refresh; return the latest.
      const instance = loadConnectAndInitialize({
        publishableKey: session.publishableKey,
        fetchClientSecret: async () => {
          // Re-mint if a prior secret was consumed/expired (same business).
          const fresh = await createPayoutAccountSession(businessId);
          sessionRef.current = fresh;
          return fresh.clientSecret;
        },
        appearance: {
          variables: {
            colorPrimary: '#4F46E5',
            fontFamily: 'Nunito, sans-serif',
            borderRadius: '8px',
          },
        },
      });

      setConnectInstance(instance);
      setShowOnboarding(true);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Could not start payout setup. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  // When the organizer exits the embedded flow, tear it down and re-fetch status.
  const handleOnboardingExit = useCallback(() => {
    setShowOnboarding(false);
    setConnectInstance(null);
    fetchStatus();
  }, [fetchStatus]);

  // Stripe fires this as the account navigates between onboarding steps. It's an
  // analytics signal (not authoritative — exit still re-fetches the real status), but
  // once they've moved past the first screen we optimistically reflect "in progress" in
  // the status card so it updates live instead of staying on "Not set up".
  const handleStepChange = useCallback(() => {
    setStatus((prev) => {
      const s = prev?.status || 'none';
      // Don't downgrade an already-known enabled/restricted state.
      if (s === 'none') return { ...(prev || {}), status: 'onboarding' };
      return prev;
    });
  }, []);

  // Reset / start over: release the connected account + clear payout setup for THIS
  // business. Confirmation is a styled dialog (matches the Log Out confirmation).
  const confirmReset = async () => {
    setResetDialogOpen(false);
    setResetting(true);
    try {
      const businessId = await resolveBusinessId();
      await resetPayouts(businessId);
      businessIdRef.current = businessId; // keep resolved id
      setShowOnboarding(false);
      setConnectInstance(null);
      toast.success('Payout setup reset. You can start over.');
      await fetchStatus();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Could not reset payouts. Please try again.');
    } finally {
      setResetting(false);
    }
  };

  const currentStatus = status?.status || 'none';
  const meta = STATUS_META[currentStatus] || STATUS_META.none;
  // When the selected business is a child under an organization, payouts are managed by
  // the org — this business inherits the org's account and cannot set up/reset here.
  const orgManaged = !!status?.isChildInheriting;
  // When the selected business IS the organization, its banking covers every child
  // business under it (ownedByOrg true, but it is not itself inheriting).
  const isOrgOwner = !!status?.ownedByOrg && !status?.isChildInheriting;

  // The status summary is its OWN panel on the outer right (a sibling of the section
  // card, like the left nav) — not nested inside the body. The section card's body is
  // reserved for Connect content only (the prompt + CTA, or the embedded onboarding).
  const statusCard = (
    <Box
      sx={{
        backgroundColor: 'var(--ktd-panel, #FFFFFF)',
        border: '1px solid var(--ktd-line, #EEF0F3)',
        borderRadius: '16px',
        padding: '20px',
        boxShadow: '0 1px 2px rgba(16,24,40,0.04)',
      }}
      data-testid="payout-status-card"
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', mb: 1.5 }}>
        <AccountBalanceOutlinedIcon sx={{ color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)', fontSize: '22px' }} />
        <Typography sx={{ fontSize: '14px', fontWeight: 600, color: 'var(--ktd-ink, #111827)' }}>
          Payout status
        </Typography>
      </Box>

      <Chip
        icon={currentStatus === 'enabled' ? <CheckCircleOutlineIcon sx={{ fontSize: '15px !important' }} /> : undefined}
        label={meta.chipLabel}
        size="small"
        sx={{
          backgroundColor: meta.chipBg,
          color: meta.chipColor,
          fontWeight: 500,
          fontSize: '12px',
          height: '24px',
          mb: 1,
          '& .MuiChip-icon': { color: meta.chipColor },
        }}
        data-testid={`payout-status-chip-${currentStatus}`}
      />

      <Typography sx={{ fontSize: '13px', color: 'var(--ktd-ink-soft, #6B7280)' }}>
        {currentStatus === 'enabled'
          ? 'Bank account connected'
          : currentStatus === 'none'
          ? 'Not set up yet'
          : 'Setup in progress'}
      </Typography>

      {/* Org-managed note for a child business (read-only). */}
      {orgManaged && (
        <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-soft, #6B7280)', mt: 2 }} data-testid="payout-org-managed-note">
          Managed by your organization.
        </Typography>
      )}

      {/* Org owner note: this account covers all child businesses. */}
      {isOrgOwner && (
        <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-soft, #6B7280)', mt: 2 }} data-testid="payout-org-owner-note">
          Applies to all businesses in your organization.
        </Typography>
      )}

      {/* Primary CTA (set up / update payout details) — moved to the right status
          card. Hidden for a child business whose payouts are org-managed. */}
      {!orgManaged && (
        <Button
          variant="contained"
          fullWidth
          onClick={handleStartOnboarding}
          disabled={starting || loading || resetting}
          startIcon={starting ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
          sx={{
            mt: 2,
            textTransform: 'none',
            fontWeight: 500,
            fontSize: '14px',
            borderRadius: '8px',
            padding: '9px 18px',
            backgroundColor: '#4F46E5',
            '&:hover': { backgroundColor: '#4338CA' },
          }}
          data-testid="payout-cta-button"
        >
          {starting ? 'Loading…' : meta.cta}
        </Button>
      )}

      {/* Reset / start over — only when there's an account to release AND this business
          owns payouts (not a child inheriting from an org). */}
      {currentStatus !== 'none' && !orgManaged && (
        <Button
          variant="outlined"
          fullWidth
          onClick={() => setResetDialogOpen(true)}
          disabled={resetting || starting}
          startIcon={resetting ? <CircularProgress size={14} sx={{ color: 'color-mix(in srgb, #DC2626 var(--ktd-text-mix, 100%), #fff)' }} /> : null}
          sx={{
            mt: 2,
            textTransform: 'none',
            fontWeight: 500,
            fontSize: '13px',
            borderRadius: '8px',
            padding: '8px 14px',
            color: 'color-mix(in srgb, #DC2626 var(--ktd-text-mix, 100%), #fff)',
            borderColor: '#FCA5A5',
            '&:hover': { backgroundColor: 'color-mix(in srgb, #FEF2F2 var(--ktd-tint, 100%), var(--ktd-panel, #fff))', borderColor: '#EF4444' },
          }}
          data-testid="payout-reset-button"
        >
          {resetting ? 'Resetting…' : 'Reset payouts'}
        </Button>
      )}

      <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-mute, #9CA3AF)', mt: 2 }}>
        Banking details are collected securely by our third-party banking system inside
        this page. My Tabs never sees your raw bank information.
      </Typography>
    </Box>
  );

  // Main (middle) column — Connect content only.
  const mainContent = error ? (
    <Alert
      severity="warning"
      icon={<WarningAmberIcon />}
      sx={{
        borderRadius: '10px',
        backgroundColor: 'color-mix(in srgb, #FFFBEB var(--ktd-tint, 100%), var(--ktd-panel, #fff))',
        border: '1px solid color-mix(in srgb, #FDE68A var(--ktd-tint-line, 100%), var(--ktd-panel, #fff))',
        '& .MuiAlert-message': { fontSize: '14px', color: 'color-mix(in srgb, #92400E var(--ktd-text-mix, 100%), #fff)' },
      }}
      data-testid="payout-status-error"
    >
      We couldn't load your payout status. Please refresh and try again.
    </Alert>
  ) : showOnboarding && connectInstance ? (
    // ── Embedded onboarding (inline, no redirect) ──
    <Box data-testid="payout-embedded-onboarding">
      <ConnectComponentsProvider connectInstance={connectInstance}>
        <ConnectAccountOnboarding
          onExit={handleOnboardingExit}
          onStepChange={handleStepChange}
          // White-label: point terms/privacy at My Tabs' own agreements so the
          // embedded flow reads as My Tabs, not Stripe. (Stripe still requires a
          // minimal "powered by" disclosure that can't be fully removed.)
          // These resolve on the public customer site (mytabs.app), which hosts the
          // /terms and /privacy pages (including the Stripe/Connect disclosures).
          fullTermsOfServiceUrl="https://mytabs.app/terms"
          privacyPolicyUrl="https://mytabs.app/privacy"
        />
      </ConnectComponentsProvider>
      <Button
        onClick={handleOnboardingExit}
        sx={{ mt: 2, textTransform: 'none', fontSize: '13px', color: 'var(--ktd-ink-soft, #6B7280)' }}
        data-testid="payout-onboarding-close"
      >
        Close
      </Button>
    </Box>
  ) : orgManaged ? (
    // Child business under an organization: payouts are managed at the org level.
    <Box data-testid="payout-org-managed">
      <Typography sx={{ fontSize: '14px', color: 'var(--ktd-ink, #374151)', mb: 2 }}>
        Payouts for this business are managed by your organization. Revenue is paid out to
        the organization's connected bank account.
      </Typography>

      {status?.bankAccount && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            backgroundColor: 'var(--ktd-bg, #FAFBFC)',
            border: '1px solid var(--ktd-line, #EEF0F3)',
            borderRadius: '10px',
            padding: '14px 16px',
          }}
          data-testid="payout-bank-details"
        >
          <AccountBalanceOutlinedIcon sx={{ color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)', fontSize: '22px' }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '14px', fontWeight: 600, color: 'var(--ktd-ink, #111827)' }}>
              {status.bankAccount.bankName || 'Bank account'}
            </Typography>
            <Typography sx={{ fontSize: '13px', color: 'var(--ktd-ink-soft, #6B7280)' }}>
              {status.bankAccount.last4 ? `Account ending in ${status.bankAccount.last4}` : 'Connected'}
            </Typography>
          </Box>
        </Box>
      )}
    </Box>
  ) : (
    <Box data-testid="payout-connect-prompt">
      {/* Organization owner: make it explicit this banking covers every child business. */}
      {isOrgOwner && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            backgroundColor: 'color-mix(in srgb, #EEF2FF var(--ktd-tint, 100%), var(--ktd-panel, #fff))',
            border: '1px solid color-mix(in srgb, #C7D2FE var(--ktd-tint-line, 100%), var(--ktd-panel, #fff))',
            borderRadius: '10px',
            padding: '12px 14px',
            mb: 2,
          }}
          data-testid="payout-org-owner-banner"
        >
          <ApartmentOutlinedIcon sx={{ color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)', fontSize: '20px', mt: '1px' }} />
          <Typography sx={{ fontSize: '13px', color: 'color-mix(in srgb, #3730A3 var(--ktd-text-mix, 100%), #fff)' }}>
            This is your organization's bank account. Payouts set up here apply to your
            organization and <strong>all of its businesses</strong> — you only need to set
            this up once.
          </Typography>
        </Box>
      )}

      <Typography sx={{ fontSize: '14px', color: 'var(--ktd-ink, #374151)', mb: 2 }} data-testid="payout-next-step">
        {meta.nextStep}
      </Typography>

      {/* When connected, show a real "Banking" summary so it reads as a bank view. */}
      {currentStatus === 'enabled' && status?.bankAccount && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            backgroundColor: 'var(--ktd-bg, #FAFBFC)',
            border: '1px solid var(--ktd-line, #EEF0F3)',
            borderRadius: '10px',
            padding: '14px 16px',
            mb: 2,
          }}
          data-testid="payout-bank-details"
        >
          <AccountBalanceOutlinedIcon sx={{ color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)', fontSize: '22px' }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '14px', fontWeight: 600, color: 'var(--ktd-ink, #111827)' }}>
              {status.bankAccount.bankName || 'Bank account'}
              {status.bankAccount.currency ? (
                <Box
                  component="span"
                  sx={{
                    ml: 1,
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--ktd-ink-soft, #6B7280)',
                    backgroundColor: 'var(--ktd-bg, #F3F4F6)',
                    borderRadius: '6px',
                    padding: '2px 6px',
                    textTransform: 'uppercase',
                  }}
                >
                  {status.bankAccount.currency}
                </Box>
              ) : null}
            </Typography>
            <Typography sx={{ fontSize: '13px', color: 'var(--ktd-ink-soft, #6B7280)' }}>
              {status.bankAccount.last4
                ? `Account ending in ${status.bankAccount.last4}`
                : 'Connected'}
            </Typography>
          </Box>
        </Box>
      )}

      {/* Payout history (journal-derived) — shown once payouts are active. */}
      {currentStatus === 'enabled' && history && (
        <Box sx={{ mt: 3 }} data-testid="payout-history">
          <Typography sx={{ fontSize: '14px', fontWeight: 600, color: 'var(--ktd-ink, #111827)', mb: 1.5 }}>
            Payout history
          </Typography>

          {/* Summary tiles */}
          {history.summary && (
            <Box sx={{ display: 'flex', gap: '12px', flexWrap: 'wrap', mb: 2 }}>
              <Box
                sx={{ flex: '1 1 140px', backgroundColor: 'color-mix(in srgb, #F5F3FF var(--ktd-tint, 100%), var(--ktd-panel, #fff))', borderRadius: '10px', padding: '12px 14px' }}
                data-testid="payout-outstanding"
              >
                <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-soft, #6B7280)' }}>Available to pay out</Typography>
                <Typography sx={{ fontSize: '18px', fontWeight: 700, color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)' }}>
                  {formatCents(history.summary.outstandingPayableCents, history.summary.currency)}
                </Typography>
              </Box>
              <Box sx={{ flex: '1 1 140px', backgroundColor: 'var(--ktd-bg, #FAFBFC)', borderRadius: '10px', padding: '12px 14px' }}>
                <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-soft, #6B7280)' }}>Lifetime earned</Typography>
                <Typography sx={{ fontSize: '18px', fontWeight: 700, color: 'var(--ktd-ink, #111827)' }}>
                  {formatCents(history.summary.lifetimeEarnedCents, history.summary.currency)}
                </Typography>
              </Box>
              <Box sx={{ flex: '1 1 140px', backgroundColor: 'var(--ktd-bg, #FAFBFC)', borderRadius: '10px', padding: '12px 14px' }}>
                <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-soft, #6B7280)' }}>Paid out</Typography>
                <Typography sx={{ fontSize: '18px', fontWeight: 700, color: 'var(--ktd-ink, #111827)' }}>
                  {formatCents(history.summary.lifetimePaidOutCents, history.summary.currency)}
                </Typography>
              </Box>
            </Box>
          )}

          {/* Rows */}
          {history.rows && history.rows.length > 0 ? (
            <Box sx={{ border: '1px solid var(--ktd-line, #EEF0F3)', borderRadius: '10px', overflow: 'hidden' }}>
              {history.rows.map((row) => (
                <Box
                  key={row.transactionId}
                  data-testid="payout-history-row"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--ktd-line, #F3F4F6)',
                    '&:last-child': { borderBottom: 'none' },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: '13px', fontWeight: 600, color: 'var(--ktd-ink, #111827)' }}>
                      {row.type === 'SALE' ? 'Ticket sale' : row.type}
                    </Typography>
                    <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-mute, #9CA3AF)' }}>
                      {formatDate(row.effectiveAt)}
                    </Typography>
                  </Box>
                  <Typography
                    sx={{
                      fontSize: '14px',
                      fontWeight: 600,
                      color: row.organizerAmountCents >= 0 ? '#059669' : 'color-mix(in srgb, #DC2626 var(--ktd-text-mix, 100%), #fff)',
                    }}
                  >
                    {row.organizerAmountCents >= 0 ? '+' : ''}
                    {formatCents(row.organizerAmountCents, row.currency)}
                  </Typography>
                </Box>
              ))}
            </Box>
          ) : (
            <Typography
              sx={{ fontSize: '13px', color: 'var(--ktd-ink-mute, #9CA3AF)', py: 2 }}
              data-testid="payout-history-empty"
            >
              No payouts yet. Once you sell tickets, your payout activity will appear here.
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );

  // ── "Payouts by Event" tab content ──
  // A per-event payout table scoped to the selected business. Never renders raw
  // connected-account (acct_) or Stripe payout (po_) ids.
  const events = eventPayouts?.events || [];
  const byEventContent = (
    <SettingsCard
      title="Payouts by event"
      subtitle="Each event's payout is released about 10 business days after it ends. Track what's held and what's been paid out here."
      loading={false}
    >
      {eventPayoutsError ? (
        <Alert
          severity="warning"
          icon={<WarningAmberIcon />}
          sx={{
            borderRadius: '10px',
            backgroundColor: 'color-mix(in srgb, #FFFBEB var(--ktd-tint, 100%), var(--ktd-panel, #fff))',
            border: '1px solid color-mix(in srgb, #FDE68A var(--ktd-tint-line, 100%), var(--ktd-panel, #fff))',
            '& .MuiAlert-message': { fontSize: '14px', color: 'color-mix(in srgb, #92400E var(--ktd-text-mix, 100%), #fff)' },
          }}
          data-testid="event-payouts-error"
        >
          We couldn't load your event payouts. Please refresh and try again.
        </Alert>
      ) : eventPayoutsLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }} data-testid="event-payouts-loading">
          <CircularProgress size={22} sx={{ color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)' }} />
        </Box>
      ) : events.length === 0 ? (
        <Typography
          sx={{ fontSize: '13px', color: 'var(--ktd-ink-mute, #9CA3AF)', py: 2 }}
          data-testid="event-payouts-empty"
        >
          No event payouts yet. Once you sell tickets, each event's payout will appear here
          with its release date.
        </Typography>
      ) : (
        <Box
          sx={{ border: '1px solid var(--ktd-line, #EEF0F3)', borderRadius: '10px', overflow: 'hidden' }}
          data-testid="event-payouts-table"
        >
          {/* Header row */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 14px',
              backgroundColor: 'var(--ktd-bg, #FAFBFC)',
              borderBottom: '1px solid var(--ktd-line, #EEF0F3)',
            }}
          >
            <Typography sx={{ flex: 2, fontSize: '12px', fontWeight: 600, color: 'var(--ktd-ink-soft, #6B7280)' }}>Event</Typography>
            <Typography sx={{ flex: 1, fontSize: '12px', fontWeight: 600, color: 'var(--ktd-ink-soft, #6B7280)' }}>Release date</Typography>
            <Typography sx={{ flex: 1, fontSize: '12px', fontWeight: 600, color: 'var(--ktd-ink-soft, #6B7280)' }}>Status</Typography>
            <Typography sx={{ flex: 1, fontSize: '12px', fontWeight: 600, color: 'var(--ktd-ink-soft, #6B7280)', textAlign: 'right' }}>Net</Typography>
          </Box>

          {events.map((ev) => {
            const chipMeta = EVENT_STATUS_META[ev.payoutStatus] || EVENT_STATUS_META.skipped;
            const netCents = netCentsForEvent(ev);
            return (
              <Box
                key={ev.eventId}
                data-testid="event-payout-row"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 14px',
                  borderBottom: '1px solid var(--ktd-line, #F3F4F6)',
                  '&:last-child': { borderBottom: 'none' },
                }}
              >
                {/* Event name + date */}
                <Box sx={{ flex: 2, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '13px', fontWeight: 600, color: 'var(--ktd-ink, #111827)' }}>
                    {ev.eventName || 'Event'}
                  </Typography>
                  <Typography sx={{ fontSize: '12px', color: 'var(--ktd-ink-mute, #9CA3AF)' }}>
                    {formatDate(ev.eventDate)}
                  </Typography>
                </Box>

                {/* Release date */}
                <Typography sx={{ flex: 1, fontSize: '13px', color: 'var(--ktd-ink, #374151)' }}>
                  {formatDate(ev.releaseDate)}
                </Typography>

                {/* Status chip (with an on-hold indicator when a hold is active) */}
                <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                  <Chip
                    label={chipMeta.label}
                    size="small"
                    sx={{
                      backgroundColor: chipMeta.bg,
                      color: chipMeta.color,
                      fontWeight: 500,
                      fontSize: '12px',
                      height: '22px',
                    }}
                    data-testid={`event-payout-status-chip-${ev.payoutStatus}`}
                  />
                  {ev.holdActive && ev.payoutStatus !== 'on-hold' && (
                    <Tooltip title={ev.holdReason ? `On hold: ${ev.holdReason}` : 'On hold'}>
                      <Box
                        component="span"
                        data-testid="event-payout-hold-indicator"
                        sx={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          backgroundColor: '#DC2626',
                          flexShrink: 0,
                        }}
                      />
                    </Tooltip>
                  )}
                </Box>

                {/* Net */}
                <Typography sx={{ flex: 1, fontSize: '14px', fontWeight: 600, color: 'var(--ktd-ink, #111827)', textAlign: 'right' }}>
                  {formatCents(netCents, eventPayouts?.currency)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </SettingsCard>
  );

  const bankingContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: isNarrow ? 'column' : 'row',
        gap: '24px',
        alignItems: 'flex-start',
      }}
    >
      {/* Main (middle) panel: the section card holds Connect content only */}
      <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
        <SettingsCard
          title="Payouts & Banking"
          subtitle="Connect a bank account to receive revenue from your ticket sales, raffles, and more"
          loading={loading}
        >
          {mainContent}
        </SettingsCard>
      </Box>

      {/* Outer-right panel: standalone status card (sibling of the section card) */}
      <Box sx={{ width: isNarrow ? '100%' : '300px', flexShrink: 0 }}>{statusCard}</Box>

      {/* Reset confirmation — styled to match the Log Out confirmation dialog. */}
      <Dialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        PaperProps={{
          sx: {
            borderRadius: '16px',
            padding: '8px',
            maxWidth: '380px',
            width: '100%',
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
          },
        }}
        data-testid="payout-reset-dialog"
      >
        <DialogTitle
          sx={{
            fontFamily: 'Outfit, sans-serif',
            fontSize: '18px',
            fontWeight: 600,
            color: 'var(--ktd-ink, #111827)',
            padding: '20px 24px 8px',
          }}
        >
          Reset payouts
        </DialogTitle>
        <DialogContent sx={{ padding: '12px 24px' }}>
          <Typography sx={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--ktd-ink-soft, #6B7280)' }}>
            Are you sure you want to reset payouts? This releases the connected bank account
            for this business and starts setup over.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ padding: '12px 24px 20px', gap: '12px' }}>
          <Button
            onClick={() => setResetDialogOpen(false)}
            variant="outlined"
            sx={{
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '14px',
              borderRadius: '8px',
              padding: '8px 20px',
              color: 'var(--ktd-ink-soft, #6B7280)',
              borderColor: 'var(--ktd-line, #E5E7EB)',
              '&:hover': { backgroundColor: 'var(--ktd-bg, #F9FAFB)', borderColor: 'var(--ktd-line, #D1D5DB)' },
            }}
            data-testid="payout-reset-cancel"
          >
            Cancel
          </Button>
          <Button
            onClick={confirmReset}
            variant="contained"
            disableElevation
            sx={{
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '14px',
              borderRadius: '8px',
              padding: '8px 20px',
              backgroundColor: '#EF4444',
              '&:hover': { backgroundColor: '#DC2626' },
            }}
            data-testid="payout-reset-confirm"
          >
            Reset payouts
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );

  return (
    <Box data-testid="section-payouts">
      {/* Tab bar: existing content ("Banking") + new "Payouts by Event" view. Both
          tabs stay mounted at the component level, so switching does NOT remount the
          Connect instance or reset onboarding state. */}
      <Tabs
        value={activeTab}
        onChange={(_e, next) => setActiveTab(next)}
        sx={{
          mb: 3,
          minHeight: '40px',
          '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: '14px', minHeight: '40px' },
          '& .Mui-selected': { color: 'color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff) !important' },
          '& .MuiTabs-indicator': { backgroundColor: '#4F46E5' },
        }}
      >
        <Tab value="banking" label="Banking" data-testid="payouts-tab-banking" />
        <Tab value="by-event" label="Payouts by Event" data-testid="payouts-tab-by-event" />
      </Tabs>

      {/* Keep Banking mounted (hidden when inactive) so the embedded Connect instance is
          never torn down by a tab switch; only render the by-event view on demand. */}
      <Box sx={{ display: activeTab === 'banking' ? 'block' : 'none' }}>{bankingContent}</Box>
      {activeTab === 'by-event' && byEventContent}
    </Box>
  );
};

export default PayoutsSection;
