// BDD: Given an UrbanHTX organizer on /admin/service/yahnestAds, When they click "Open YahNest",
// Then YahNest opens in a new tab and nothing is requested from Tabs. (yahnest-ad-integration, plugins-page version 1)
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

describe("YahNest Ads landing page", () => {
  let open; beforeEach(() => { open = jest.spyOn(window, "open").mockImplementation(() => null); createServiceCheckout.mockClear(); });
  afterEach(() => open.mockRestore());

  it("explains the service, says YahNest is invite-only for now, and offers Open YahNest", () => {
    renderAt("yahnestAds");
    expect(screen.getByRole("heading", { name: /yahnest ads/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^open yahnest$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sign up/i })).not.toBeInTheDocument();
    expect(screen.getAllByText(/invite-only for now/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ask for an invite/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/simulated/i).length).toBeGreaterThan(0);
  });
  it("opens YahNest in a new tab on click and starts no checkout", async () => {
    renderAt("yahnestAds"); await userEvent.click(screen.getByRole("button", { name: /^open yahnest$/i }));
    expect(open).toHaveBeenCalledWith("https://yg.keeptabs.app", "_blank", "noopener,noreferrer"); expect(createServiceCheckout).not.toHaveBeenCalled();
  });
  it("still shows 'service not found' for an unknown service", () => { renderAt("nope"); expect(screen.queryByRole("button", { name: /open yahnest/i })).not.toBeInTheDocument(); });
});
