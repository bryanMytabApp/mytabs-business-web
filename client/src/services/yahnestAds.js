import http from "../utils/axios/http";

// YG Ad Agent ad integration (spec .kiro/specs/yahnest-ad-integration). The browser sends ids only;
// the backend builds the allowlisted event brief and calls YG Ad Agent server to server.

/** Should the Promote button show for this event? Never throws: any failure means "not eligible". */
export const getEligibility = async (eventUserId, eventId) => {
  try {
    const response = await http.get("yahnest/eligibility", { params: { userId: eventUserId, eventId } });
    return response.data;
  } catch (error) {
    return { eligible: false };
  }
};

/** Start a hand-off. Returns { adRequestId, uiLink }. Throws on failure so the card can show its error. */
export const startHandoff = async (eventUserId, eventId) => {
  const response = await http.post("yahnest/ad-handoffs", { userId: eventUserId, eventId });
  return response.data;
};

/** Ask for a fresh link to continue an open ad request. Returns { uiLink }. */
export const refreshLink = async (adRequestId, accountId) => {
  const response = await http.post(`yahnest/ad-requests/${encodeURIComponent(adRequestId)}/link`, { accountId });
  return response.data;
};
