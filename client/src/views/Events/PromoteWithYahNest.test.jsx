// Validates Requirements 1.1-1.6, 4.1, 4.4, 4.5, 8.2, 9.1 (yahnest-ad-integration)
// BDD: Given an organizer on an event page, When the backend says they are eligible, Then the Promote card shows.
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PromoteWithYahNest from "./PromoteWithYahNest";
import { getEligibility, startHandoff, refreshLink } from "../../services/yahnestAds";

jest.mock("../../services/yahnestAds");

const open = jest.fn();
beforeEach(() => { jest.clearAllMocks(); window.open = open; open.mockReturnValue({}); });
const renderIt = () => render(<PromoteWithYahNest eventUserId="u1" eventId="e1" />);

describe("PromoteWithYahNest", () => {
  it("shows a loading state first, then the card with the button", async () => {
    getEligibility.mockResolvedValue({ eligible: true });
    renderIt();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /promote with yahnest/i })).toBeEnabled();
    expect(screen.getByText(/Create an ad for this event/i)).toBeInTheDocument();
  });
  it("renders nothing when the account is not eligible (no entitlement)", async () => {
    getEligibility.mockResolvedValue({ eligible: false });
    const { container } = renderIt();
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });
  it("renders nothing for a private event", async () => {
    getEligibility.mockResolvedValue({ eligible: false, hidden: true, reason: "Private events cannot be promoted." });
    const { container } = renderIt();
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });
  it("shows a disabled button with the plain reason for a past or draft event", async () => {
    getEligibility.mockResolvedValue({ eligible: false, reason: "This event has already started." });
    renderIt();
    expect(await screen.findByRole("button", { name: /promote with yahnest/i })).toBeDisabled();
    expect(screen.getByText("This event has already started.")).toBeInTheDocument();
  });
  it("starts the hand-off on tap, ignores a second tap while loading, and opens the link in a new tab", async () => {
    getEligibility.mockResolvedValue({ eligible: true });
    let resolve; startHandoff.mockReturnValue(new Promise((r) => { resolve = r; }));
    renderIt(); const btn = await screen.findByRole("button", { name: /promote with yahnest/i });
    await userEvent.click(btn); await userEvent.click(btn);
    expect(startHandoff).toHaveBeenCalledTimes(1); expect(startHandoff).toHaveBeenCalledWith("u1", "e1");
    resolve({ adRequestId: "x", uiLink: "https://ui.yg.keeptabs.app/s/1" });
    await waitFor(() => expect(open).toHaveBeenCalledWith("https://ui.yg.keeptabs.app/s/1", "_blank", "noopener,noreferrer"));
  });
  it("when YahNest only offers its plain site, says the event was sent and to sign in there (no claim of a prefilled chat)", async () => {
    getEligibility.mockResolvedValue({ eligible: true });
    startHandoff.mockResolvedValue({ adRequestId: "x", uiLink: "https://yg.keeptabs.app", mode: "site" });
    renderIt(); await userEvent.click(await screen.findByRole("button", { name: /promote with yahnest/i }));
    expect(await screen.findByText(/we sent your event to yahnest\. sign in there to continue/i)).toBeInTheDocument();
    await waitFor(() => expect(open).toHaveBeenCalledWith("https://yg.keeptabs.app", "_blank", "noopener,noreferrer"));
  });
  it("labels the open-request action Continue on YahNest", async () => {
    getEligibility.mockResolvedValue({ eligible: true, accountId: "a", adRequest: { adRequestId: "x", state: "brief_received" } });
    renderIt(); expect(await screen.findByRole("button", { name: /continue on yahnest/i })).toBeInTheDocument();
  });
  it("offers an Open YahNest link when the browser blocks the new tab", async () => {
    getEligibility.mockResolvedValue({ eligible: true }); open.mockReturnValue(null);
    startHandoff.mockResolvedValue({ adRequestId: "x", uiLink: "https://ui.yg.keeptabs.app/s/1" });
    renderIt(); await userEvent.click(await screen.findByRole("button", { name: /promote with yahnest/i }));
    const link = await screen.findByRole("link", { name: /open yahnest/i });
    expect(link).toHaveAttribute("href", "https://ui.yg.keeptabs.app/s/1"); expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });
  it("shows a plain error, keeps the button usable, and returns focus to it", async () => {
    getEligibility.mockResolvedValue({ eligible: true }); startHandoff.mockRejectedValue(new Error("x"));
    renderIt(); const btn = await screen.findByRole("button", { name: /promote with yahnest/i }); await userEvent.click(btn);
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not reach yahnest.*unchanged.*try again/i);
    expect(btn).toBeEnabled(); expect(btn).toHaveFocus();
  });
  it("never opens a link that is not https", async () => {
    getEligibility.mockResolvedValue({ eligible: true }); startHandoff.mockResolvedValue({ adRequestId: "x", uiLink: "javascript:alert(1)" });
    renderIt(); await userEvent.click(await screen.findByRole("button", { name: /promote with yahnest/i }));
    expect(await screen.findByRole("alert")).toBeInTheDocument(); expect(open).not.toHaveBeenCalled();
  });
  it("with an open request shows the state chip and Continue instead of a second Promote", async () => {
    getEligibility.mockResolvedValue({ eligible: true, accountId: "acct1", adRequest: { adRequestId: "x", state: "plan_ready" } });
    refreshLink.mockResolvedValue({ uiLink: "https://ui.yg.keeptabs.app/s/new" });
    renderIt();
    expect(await screen.findByText("Plan ready")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /promote with yahnest/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /continue on yahnest/i }));
    expect(refreshLink).toHaveBeenCalledWith("x", "acct1");
    await waitFor(() => expect(open).toHaveBeenCalledWith("https://ui.yg.keeptabs.app/s/new", "_blank", "noopener,noreferrer"));
  });
  it("labels plan prices and amounts as sample or simulated when shown", async () => {
    getEligibility.mockResolvedValue({ eligible: true, accountId: "a", adRequest: { adRequestId: "x", state: "order_sent", simulatedSpentCents: 15000, paymentMode: "simulated" } });
    renderIt(); expect(await screen.findByText(/\$150/)).toHaveTextContent(/simulated/i);
  });
});
