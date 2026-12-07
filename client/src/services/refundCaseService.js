import http from "../utils/axios/http";

/**
 * Refund requests sent to the event organizer (by Tabs Support or, later, by customers).
 * The server takes the organization from the signed-in user, so none is sent here.
 */
const refundCaseService = {
  /** @returns {Promise<{cases: object[]}>} */
  async listCases() {
    const response = await http.get("organizer/refund-cases");
    return response.data;
  },

  /**
   * @param {string} caseId e.g. RC-1A2B3C4D
   * @param {{decision: 'approve'|'decline', amount_usd?: number, reason?: string}} body
   */
  async decide(caseId, body) {
    const response = await http.post(`organizer/refund-cases/${encodeURIComponent(caseId)}/decision`, body, {
      headers: { "Content-Type": "application/json" },
    });
    return response.data;
  },
};

export default refundCaseService;
