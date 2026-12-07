import React, { useCallback, useEffect, useState } from 'react';
import refundCaseService from '../../services/refundCaseService';

const WAITING = ['awaiting_event_holder', 'overdue'];
const usd = (n) => `$${Number(n).toFixed(2)}`;
const day = (iso) => (typeof iso === 'string' ? iso.slice(0, 10) : '');
const STATUS_TEXT = {
  refunded: 'Refunded', declined: 'Declined', failed: 'Refund failed', approved: 'Approved', executing: 'Sending refund', awaiting_event_holder: 'Waiting for you', overdue: 'Overdue',
};

const CSS = `
.rr-page{max-width:820px;margin:0 auto;padding:24px;font-family:'Nunito',sans-serif;color:var(--ktd-ink,#2d3748)}
.rr-page h1{font-size:22px;font-weight:800;color:#F09925;margin:0 0 6px}
.rr-sub{font-size:12.5px;color:var(--ktd-ink-soft,#6B7280);font-weight:600;margin:4px 0}
.rr-list{list-style:none;padding:0;margin:16px 0;display:flex;flex-direction:column;gap:12px}
.rr-card{background:var(--ktd-panel,#fff);border-radius:14px;padding:16px 18px;box-shadow:0 2px 12px rgba(0,0,0,.06)}
.rr-top{display:flex;justify-content:space-between;align-items:center;gap:10px}
.rr-chip{padding:4px 10px;border-radius:99px;font-size:12px;font-weight:800;background:rgba(0,119,204,.12);color:#0077cc}
.rr-chip.bad{background:rgba(239,68,68,.12);color:#dc2626}
.rr-actions{display:flex;gap:10px;margin-top:10px}
.rr-actions button{border:1.5px solid var(--ktd-line,#E5E7EB);background:var(--ktd-panel,#fff);color:inherit;border-radius:10px;padding:8px 16px;font-weight:700;cursor:pointer}
.rr-actions button:first-child{background:#F09925;color:#fff;border-color:transparent}
.rr-actions button:disabled{opacity:.5;cursor:not-allowed}
.rr-form{margin-top:10px;display:flex;flex-direction:column;gap:6px}
.rr-form input,.rr-form textarea{padding:9px 12px;border:1px solid var(--ktd-line,#E5E7EB);border-radius:8px;font:inherit;background:var(--ktd-panel,#fff);color:inherit}
.rr-problem{color:#dc2626;font-weight:700;margin-top:8px}
`;

function problemText(err) {
  const code = err && err.response && err.response.data && err.response.data.error;
  if (code === 'already_decided') return 'This request was already decided.';
  if (code === 'amount_exceeds_limit') return 'That is more than the refund limit for this request.';
  if (code === 'refund_failed') return 'The refund could not be sent. Nothing was taken from you. Try again or contact support.';
  if (code === 'reason_required') return 'Add a reason for the buyer.';
  return 'Could not save your decision. Try again.';
}

function CaseCard({ item, onDone }) {
  const [mode, setMode] = useState(null); // null | 'approve' | 'decline'
  const [amount, setAmount] = useState(String(item.amount_usd));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const waiting = WAITING.includes(item.status);
  const n = Number(amount);
  const amountOk = Number.isFinite(n) && n > 0 && Math.round(n * 100) <= Math.round(Number(item.amount_usd) * 100);

  const send = async (body) => {
    setBusy(true); setProblem('');
    try {
      await refundCaseService.decide(item.case_id, body);
      await onDone();
    } catch (e) { setProblem(problemText(e)); } finally { setBusy(false); }
  };

  return (
    <li className="rr-card" data-case={item.case_id}>
      <div className="rr-top">
        <strong>{`Ticket ${item.ticket_id}`}</strong>
        <span className={`rr-chip${item.status === 'overdue' ? ' bad' : ''}`}>{item.status === 'overdue' ? 'Overdue' : (STATUS_TEXT[item.status] || item.status)}</span>
      </div>
      <p>{`Buyer ${item.buyer_masked || 'hidden'} · ${usd(item.amount_usd)} requested`}</p>
      {item.reason && <p>{`Reason: ${item.reason}`}</p>}
      <p className="rr-sub">{`Requested ${day(item.created_at)}${item.response_due_at ? ` · answer by ${day(item.response_due_at)}` : ''}`}</p>
      {item.status === 'declined' && item.decline_reason && <p className="rr-sub">{`You declined: ${item.decline_reason}`}</p>}
      {item.status === 'refunded' && item.refunded_amount_usd !== undefined && <p className="rr-sub">{`Refunded ${usd(item.refunded_amount_usd)}`}</p>}
      {waiting && mode === null && (
        <div className="rr-actions">
          <button type="button" onClick={() => setMode('approve')}>Approve refund</button>
          <button type="button" onClick={() => setMode('decline')}>Decline</button>
        </div>
      )}
      {waiting && mode === 'approve' && (
        <div className="rr-form">
          <label htmlFor={`amt-${item.case_id}`}>Refund amount (USD)</label>
          <input id={`amt-${item.case_id}`} type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <p className="rr-sub">This sends the money back to the buyer and cannot be undone.</p>
          <div className="rr-actions">
            <button type="button" disabled={!amountOk || busy} onClick={() => send({ decision: 'approve', amount_usd: n })}>{`Yes, refund ${amountOk ? usd(n) : ''}`.trim()}</button>
            <button type="button" disabled={busy} onClick={() => { setMode(null); setProblem(''); }}>Back</button>
          </div>
        </div>
      )}
      {waiting && mode === 'decline' && (
        <div className="rr-form">
          <label htmlFor={`why-${item.case_id}`}>Reason for the buyer</label>
          <textarea id={`why-${item.case_id}`} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="rr-actions">
            <button type="button" disabled={!reason.trim() || busy} onClick={() => send({ decision: 'decline', reason: reason.trim() })}>Send decline</button>
            <button type="button" disabled={busy} onClick={() => { setMode(null); setProblem(''); }}>Back</button>
          </div>
        </div>
      )}
      {problem && <p role="alert" className="rr-problem">{problem}</p>}
    </li>
  );
}

export default function RefundRequestsView() {
  const [state, setState] = useState({ cases: [], loading: true, error: false });
  const [show, setShow] = useState('waiting');

  const load = useCallback(async () => {
    try {
      const d = await refundCaseService.listCases();
      setState({ cases: Array.isArray(d && d.cases) ? d.cases : [], loading: false, error: false });
    } catch (_) { setState((s) => ({ ...s, loading: false, error: true })); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = state.cases.filter((c) => show === 'all' || WAITING.includes(c.status));
  return (
    <div className="rr-page">
      <style>{CSS}</style>
      <h1>Refund requests</h1>
      <p className="rr-sub">Requests sent to you by Tabs Support or by buyers. Only you can approve a refund; Tabs Support cannot.</p>
      <label htmlFor="rr-show">Show</label>
      <select id="rr-show" value={show} onChange={(e) => setShow(e.target.value)}>
        <option value="waiting">Waiting for you</option>
        <option value="all">All</option>
      </select>
      {state.loading && <p role="status">Loading…</p>}
      {state.error && <p role="alert">Could not load refund requests. Try again.</p>}
      {!state.loading && !state.error && shown.length === 0 && <p>{show === 'waiting' ? 'No refund requests are waiting for you.' : 'No refund requests yet.'}</p>}
      <ul className="rr-list">
        {shown.map((c) => <CaseCard key={c.case_id} item={c} onDone={load} />)}
      </ul>
    </div>
  );
}
