// BDD (Requirement 27, founder 2026-12-29): Given the card is open, When YG's page says it is ready, Then Tabs tells it the business name and email, to fill empty fields only.
import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import YgAdAgentPopup from "./YgAdAgentPopup";
import { getJoinUrl } from "../../services/yahnestAds";

jest.mock("../../services/yahnestAds", () => ({ getJoinUrl: jest.fn() }));
const URL_ = "https://yg-ads.cloud/plugin#t=a.b";

const openCard = async (who) => {
  getJoinUrl.mockResolvedValue(URL_);
  render(<YgAdAgentPopup open businessId="BIZ-1" who={who} onClose={() => {}} />);
  const frame = await screen.findByTitle("YG Ad Agent page");
  const post = jest.spyOn(frame.contentWindow, "postMessage").mockImplementation(() => {});
  return { frame, post };
};
const say = async (frame, origin, type) => act(async () => { window.dispatchEvent(new MessageEvent("message", { data: { type }, origin, source: frame.contentWindow })); });

it("sends name (80 characters at most) and email to YG's origin after ready, never in the address", async () => {
  const { frame, post } = await openCard({ name: "N".repeat(90), email: "owner@example.test" });
  expect(post).not.toHaveBeenCalled();
  await say(frame, "https://yg-ads.cloud", "yg-plugin:ready");
  expect(post).toHaveBeenCalledWith({ type: "yg-plugin:who", name: "N".repeat(80), email: "owner@example.test" }, "https://yg-ads.cloud");
  expect(frame.getAttribute("src")).toBe(URL_);
});
it("sends nothing to another origin, or when Tabs has neither value", async () => {
  const { frame, post } = await openCard({ name: "", email: "" });
  await say(frame, "https://evil.example", "yg-plugin:ready");
  await say(frame, "https://yg-ads.cloud", "yg-plugin:ready");
  await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
  expect(post).not.toHaveBeenCalled();
});
