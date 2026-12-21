// Validates Requirements 1.1-1.6, 3.1, 4.1 (yahnest-ad-integration). No network: http is mocked.
import http from "../utils/axios/http";
import { getEligibility, startHandoff, refreshLink } from "./yahnestAds";

jest.mock("../utils/axios/http", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

beforeEach(() => jest.clearAllMocks());

describe("yahnestAds service", () => {
  it("asks the backend whether the Promote button should show", async () => {
    http.get.mockResolvedValue({ data: { eligible: true } });
    expect(await getEligibility("u1", "e1")).toEqual({ eligible: true });
    expect(http.get).toHaveBeenCalledWith("yahnest/eligibility", { params: { userId: "u1", eventId: "e1" } });
  });
  it("treats a failed eligibility call as not eligible, never an error", async () => {
    http.get.mockRejectedValue(new Error("boom"));
    expect(await getEligibility("u1", "e1")).toEqual({ eligible: false });
  });
  it("starts a hand-off with ids only in the body (no event details)", async () => {
    http.post.mockResolvedValue({ data: { adRequestId: "x", uiLink: "https://ui.yg.keeptabs.app/s/1" } });
    await startHandoff("u1", "e1");
    expect(http.post).toHaveBeenCalledWith("yahnest/ad-handoffs", { userId: "u1", eventId: "e1" });
  });
  it("asks for a fresh link for a request", async () => {
    http.post.mockResolvedValue({ data: { uiLink: "https://ui.yg.keeptabs.app/s/2" } });
    await refreshLink("x", "acct1");
    expect(http.post).toHaveBeenCalledWith("yahnest/ad-requests/x/link", { accountId: "acct1" });
  });
});
