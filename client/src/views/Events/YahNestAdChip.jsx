import React from "react";

// Plain-words labels for the ad states (R8.1). Unknown values never show raw.
const LABELS = {
  brief_received: "Waiting for YG Ad Agent",
  plan_ready: "Plan ready",
  ad_written: "Ad written",
  order_sent: "Order sent",
  reply_received: "Reply received",
  completed: "Completed",
  cancelled: "Cancelled",
};

const YahNestAdChip = ({ state }) => (
  <span
    role="status"
    style={{ display: "inline-block", padding: "4px 12px", borderRadius: 999, background: "#E8F1FB", color: "#0B3D7A", fontSize: 13, fontWeight: 600 }}
  >
    {LABELS[state] || LABELS.brief_received}
  </span>
);

export default YahNestAdChip;
