// BDD: Given the popup is available, When it is opened, Then YG's page is framed with the signed link; loading, failure and closing behave as designed.
// Validates Requirements 27.1 to 27.4, 27.7 to 27.9 (yahnest-ad-integration Part 3).
import React from "react";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import YgAdAgentPopup from "./YgAdAgentPopup";

jest.mock("../../services/yahnestAds", () => ({ getJoinUrl: jest.fn() }));
const { getJoinUrl } = require("../../services/yahnestAds");

const URL1 = "https://yg-ads.cloud/plugin#t=first.sig";
const frame = () => screen.queryByTitle("YG Ad Agent page");
const post = (data, { origin = "https://yg-ads.cloud", source } = {}) =>
  act(() => { window.dispatchEvent(new MessageEvent("message", { data, origin, source: source || frame().contentWindow })); });
const open = async (props = {}) => {
  const onClose = jest.fn();
  render(<YgAdAgentPopup open businessId="BIZ-1" onClose={onClose} {...props} />);
  await waitFor(() => expect(frame()).toBeInTheDocument());
  return { onClose };
};

beforeEach(() => { getJoinUrl.mockReset().mockResolvedValue(URL1); });
afterEach(() => jest.useRealTimers());

it("frames YG's page with the signed link, under a title and a close button, and says nothing else about YG", async () => {
  await open();
  expect(getJoinUrl).toHaveBeenCalledWith("BIZ-1");
  expect(frame()).toHaveAttribute("src", URL1);
  expect(screen.getByRole("dialog", { name: "YG Ad Agent" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  expect(screen.getByRole("progressbar", { name: /opening yg ad agent/i })).toBeInTheDocument();
  expect(screen.getByRole("dialog").textContent).not.toMatch(/price|sign up|invit/i);
});
it("stops the spinner when YG's page says it is ready", async () => {
  await open(); post({ type: "yg-plugin:ready" });
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
});
it("ignores messages from another origin or another window", async () => {
  await open();
  post({ type: "yg-plugin:ready" }, { origin: "https://evil.example" });
  post({ type: "yg-plugin:ready" }, { source: window });
  expect(screen.getByRole("progressbar")).toBeInTheDocument();
});
it("says it could not open after 10 seconds without a ready message, and offers a retry and a new tab", async () => {
  jest.useFakeTimers();
  await open();
  act(() => { jest.advanceTimersByTime(10000); });
  expect(screen.getByRole("alert")).toHaveTextContent("YG Ad Agent could not be opened. Try again.");
  expect(frame()).not.toBeInTheDocument();
  const link = screen.getByRole("link", { name: "Open in a new tab" });
  expect(link).toHaveAttribute("href", URL1); expect(link).toHaveAttribute("rel", "noopener noreferrer");
  jest.useRealTimers();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(frame()).toBeInTheDocument()); expect(getJoinUrl).toHaveBeenCalledTimes(2);
});
it("shows the failure when no link can be made", async () => {
  getJoinUrl.mockRejectedValue(new Error("502"));
  render(<YgAdAgentPopup open businessId="BIZ-1" onClose={() => {}} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be opened");
  expect(screen.queryByRole("link", { name: "Open in a new tab" })).not.toBeInTheDocument();
});
it("sends a fresh link back, to YG only, when the page asks", async () => {
  await open();
  const send = jest.spyOn(frame().contentWindow, "postMessage").mockImplementation(() => {});
  getJoinUrl.mockResolvedValue("https://yg-ads.cloud/plugin#t=second.sig");
  post({ type: "yg-plugin:ready" }); post({ type: "yg-plugin:need-link" });
  await waitFor(() => expect(send).toHaveBeenCalledWith({ type: "yg-plugin:link", token: "second.sig" }, "https://yg-ads.cloud"));
  expect(frame()).toHaveAttribute("src", URL1);
});
it("closes with the button and with Escape", async () => {
  const { onClose } = await open();
  await userEvent.click(screen.getByRole("button", { name: "Close" })); await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledTimes(2);
});
it("is 560px wide and 80% of the screen high on desktop", async () => {
  await open();
  const paper = window.getComputedStyle(screen.getByRole("dialog"));
  expect(paper.maxWidth).toBe("560px"); expect(paper.height).toBe("80vh");
});
it("fills the screen on a phone", async () => {
  const before = window.matchMedia;
  window.matchMedia = (query) => ({ matches: /max-width/.test(query), media: query, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  await open();
  expect(screen.getByRole("dialog").className).toMatch(/MuiDialog-paperFullScreen/);
  window.matchMedia = before;
});
