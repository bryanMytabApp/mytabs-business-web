import React, { useEffect, useRef, useState } from "react";
import ReactLoading from "react-loading";
import "../../components/MTBButton/MTBButton.css";
import { getEligibility, startHandoff, refreshLink } from "../../services/yahnestAds";
import YahNestAdChip from "./YahNestAdChip";

const isHttps = (url) => {
  try {
    return new URL(url).protocol === "https:";
  } catch (e) {
    return false;
  }
};
const money = (cents) => `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/**
 * "Promote with YG Ad Agent" card (Figma frame 1). Shown only when the backend says this organizer and event are eligible.
 * The browser sends ids only; YG Ad Agent opens in a new tab with the event already filled in (R1, R4, R8).
 */
const PromoteWithYahNest = ({ eventUserId, eventId }) => {
  const [elig, setElig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fallbackLink, setFallbackLink] = useState("");
  const [siteNote, setSiteNote] = useState(false);
  const buttonRef = useRef(null);

  useEffect(() => {
    let live = true;
    setElig(null);
    getEligibility(eventUserId, eventId).then((r) => {
      if (live) setElig(r || { eligible: false });
    });
    return () => {
      live = false;
    };
  }, [eventUserId, eventId]);

  useEffect(() => {
    if (error && buttonRef.current) buttonRef.current.focus();
  }, [error]);

  if (!elig) {
    return (
      <div role="progressbar" aria-label="Checking YG Ad Agent" style={{ padding: 16 }}>
        <ReactLoading type="spin" height={24} width={24} color="#00AAD6" />
      </div>
    );
  }
  if (elig.hidden || (!elig.eligible && !elig.reason)) return null;

  const openLink = (link, mode) => {
    setSiteNote(mode === "site");
    if (!isHttps(link)) throw new Error("bad link");
    const w = window.open(link, "_blank", "noopener,noreferrer");
    if (!w) setFallbackLink(link);
  };
  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setFallbackLink("");
    setSiteNote(false);
    try {
      const r = await fn();
      openLink(r.uiLink, r.mode);
    } catch (e) {
      setError("We could not reach YG Ad Agent. Your event is unchanged. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const req = elig.adRequest;
  return (
    <section aria-label="Promote with YG Ad Agent" style={{ border: "1px solid #D9DEE5", borderRadius: 12, padding: 16, margin: "16px 0", maxWidth: 420 }}>
      <div style={{ fontSize: 13, color: "#5A6472" }}>Fill more seats</div>
      <h3 style={{ margin: "4px 0 8px" }}>Create an ad for this event</h3>
      <p style={{ margin: "0 0 12px", color: "#3A4350" }}>
        YG Ad Agent plans it, writes it and sends it to local publishers. We send your event details to YG Ad Agent for you.
      </p>
      {req ? (
        <>
          <YahNestAdChip state={req.state} />
          {req.simulatedSpentCents !== undefined && <p style={{ margin: "8px 0 0" }}>{money(req.simulatedSpentCents)} spent (simulated)</p>}
          <button
            ref={buttonRef}
            type="button"
            className="MTB-button"
            style={{ marginTop: 12 }}
            disabled={busy}
            aria-busy={busy}
            onClick={() => run(() => refreshLink(req.adRequestId, elig.accountId))}
          >
            Continue on YG Ad Agent
          </button>
        </>
      ) : (
        <>
          <button
            ref={buttonRef}
            type="button"
            className="MTB-button"
            disabled={!elig.eligible || busy}
            aria-busy={busy}
            onClick={() => run(() => startHandoff(eventUserId, eventId))}
          >
            Promote with YG Ad Agent
          </button>
          {!elig.eligible && <p style={{ margin: "8px 0 0", color: "#5A6472" }}>{elig.reason}</p>}
        </>
      )}
      {error && (
        <p role="alert" style={{ margin: "8px 0 0", color: "#B3261E" }}>
          {error}
        </p>
      )}
      {siteNote && <p style={{ margin: "8px 0 0" }}>We sent your event to YG Ad Agent. Sign in there to continue.</p>}
      {fallbackLink && (
        <p style={{ margin: "8px 0 0" }}>
          <a href={fallbackLink} target="_blank" rel="noopener noreferrer">
            Open YG Ad Agent
          </a>
        </p>
      )}
    </section>
  );
};

export default PromoteWithYahNest;
