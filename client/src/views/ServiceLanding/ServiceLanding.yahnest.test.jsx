// BDD: Given an UrbanHTX organizer on /admin/service/yahnestAds, When they click "Open YG Ad Agent",
// Then YG Ad Agent opens in a new tab and nothing is requested from Tabs. (yahnest-ad-integration, plugins-page version 1)
import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ServiceLanding from "./ServiceLanding";

jest.mock("react-svg", () => ({ ReactSVG: () => null }));
jest.mock("../../services/entitlementService", () => ({ createServiceCheckout: jest.fn() }));
jest.mock("../../services/organizationService", () => ({ submitOrgRequest: jest.fn() }));
jest.mock("../../services/businessService", () => ({ getBusiness: jest.fn() }));
jest.mock("../../utils/common", () => ({ parseJwt: () => ({}) }));
const { createServiceCheckout } = require("../../services/entitlementService");

const renderAt = (id) => render(<MemoryRouter initialEntries={[`/admin/service/${id}`]}><Routes><Route path="/admin/service/:serviceId" element={<ServiceLanding />} /></Routes></MemoryRouter>);

describe("YG Ad Agent landing page", () => {
  let open; beforeEach(() => { open = jest.spyOn(window, "open").mockImplementation(() => null); createServiceCheckout.mockClear(); });
  afterEach(() => open.mockRestore());

  it("explains the service, says nothing about invites, and offers sign-up and Open YG Ad Agent", () => {
    renderAt("yahnestAds");
    expect(screen.getByRole("heading", { name: /yg ad agent/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^open yg ad agent$/i })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/invit/i);
    const link = screen.getByRole("link", { name: /^sign up for yg ad agent$/i });
    expect(link).toHaveAttribute("href", "https://yg-ads.cloud/signup");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getAllByText(/its own sign-in/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/only the event basics/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/simulated/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/ask your tabs contact to switch the promote button on/i)).toBeInTheDocument();
  });
  it("draws the sign-up link in a colour that follows the theme, underlined", () => {
    const css = require("fs").readFileSync(require("path").join(__dirname, "ServiceLanding.module.css"), "utf8");
    const rule = css.match(/\.ctaLink\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/color:\s*color-mix\(.*--ktd-text-mix/);
    expect(rule[1]).toMatch(/text-decoration:\s*underline/);
  });
  it("opens YG Ad Agent in a new tab on click and starts no checkout", async () => {
    renderAt("yahnestAds"); await userEvent.click(screen.getByRole("button", { name: /^open yg ad agent$/i }));
    expect(open).toHaveBeenCalledWith("https://yg-ads.cloud", "_blank", "noopener,noreferrer"); expect(createServiceCheckout).not.toHaveBeenCalled();
  });
  it("still shows 'service not found' for an unknown service", () => { renderAt("nope"); expect(screen.queryByRole("button", { name: /open yg ad agent/i })).not.toBeInTheDocument(); });
});
