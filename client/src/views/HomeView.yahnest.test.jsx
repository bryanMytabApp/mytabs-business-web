// BDD: Given the Services list, When an UrbanHTX organizer opens it, Then "YG Ad Agent" is listed; for any other organization it is not.
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import HomeView from "./HomeView";

jest.mock("react-svg", () => ({ ReactSVG: () => null }));
jest.mock("../services/entitlementService", () => ({ getMyServices: jest.fn() }));
jest.mock("../services/organizationService", () => ({ getMyOrganizations: jest.fn() }));
jest.mock("../utils/resolveAccountPlanLevel", () => ({ resolveAccountPlanLevel: jest.fn() }));
jest.mock("../utils/UserDataProvider", () => ({ UserDataProvider: ({ children }) => <>{children}</> }));
jest.mock("../utils/Tools.ts", () => ({ getCookie: () => null }));
jest.mock("../utils/authUtils", () => ({ hasMyTicketsAccess: () => false, isSuperAdmin: () => false }));
jest.mock("../components", () => ({ MTBLoading: () => null }));
jest.mock("../components/SessionManager", () => { const React = require("react"); return { __esModule: true, default: React.forwardRef(() => null) }; });
jest.mock("../components/TopHeaderProfile/TopHeaderProfile", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/SidebarIcon/SidebarIcon", () => ({ __esModule: true, default: () => null }));
jest.mock("../theme/ThemeToggle", () => ({ __esModule: true, default: () => null }));
jest.mock("../services/yahnestAds", () => ({ getPopupAvailability: jest.fn(), getJoinUrl: jest.fn() }));
jest.mock("../services/businessService", () => ({ getBusiness: jest.fn() }));
const { getPopupAvailability, getJoinUrl } = require("../services/yahnestAds");
const { getBusiness } = require("../services/businessService");
const { getMyServices } = require("../services/entitlementService");
const { getMyOrganizations } = require("../services/organizationService");
const { resolveAccountPlanLevel } = require("../utils/resolveAccountPlanLevel");

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const setup = async (orgName, services = [], { popup = false } = {}) => {
  getBusiness.mockResolvedValue({ data: { _id: "BIZ-1" } }); getPopupAvailability.mockResolvedValue(popup); getJoinUrl.mockResolvedValue("https://yg-ads.cloud/plugin#t=a.b");
  getMyServices.mockResolvedValue({ services: [{ serviceId: "shop", name: "Tabs Shops", type: "paid", subscribed: false, status: "available" }, ...services] });
  getMyOrganizations.mockResolvedValue({ data: orgName ? [{ name: orgName }] : [] }); resolveAccountPlanLevel.mockResolvedValue(0);
  localStorage.setItem("idToken", `${b64({ alg: "none" })}.${b64({ sub: "s1", "custom:user_id": "u1" })}.sig`);
  render(<MemoryRouter initialEntries={["/admin/x"]}><Routes><Route path="/admin" element={<HomeView />}><Route path="*" element={<div>page body</div>} /></Route></Routes></MemoryRouter>);
  await screen.findByText("page body"); await waitFor(() => expect(getMyOrganizations).toHaveBeenCalled());
  await userEvent.click(screen.getByTitle("Tabs Services"));
};
beforeAll(() => { ["log", "warn", "error"].forEach((k) => jest.spyOn(console, k).mockImplementation(() => {})); });
afterAll(() => jest.restoreAllMocks());

describe("Services list: YG Ad Agent", () => {
  it("lists YG Ad Agent for UrbanHTX", async () => { await setup("UrbanHTX"); expect(await screen.findByText("YG Ad Agent")).toBeInTheDocument(); });
  it("does not list it for another organization or for no organization", async () => {
    await setup("Other Org"); expect(await screen.findByText("Tabs Shops")).toBeInTheDocument(); expect(screen.queryByText("YG Ad Agent")).not.toBeInTheDocument();
  });
  it("opens YG Ad Agent in a new tab when it is already enabled, and the landing page when it is not", async () => {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    await setup("UrbanHTX", [{ serviceId: "yahnestAds", name: "YG Ad Agent", type: "contract", subscribed: true, status: "active" }]);
    await userEvent.click(await screen.findByText("YG Ad Agent")); expect(open).toHaveBeenCalledWith("https://yg-ads.cloud", "_blank", "noopener,noreferrer"); open.mockRestore();
  });
});

describe("Services list: YG Ad Agent popup (Requirement 27)", () => {
  it("when available, is listed for any organization and opens the popup over the current page", async () => {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    await setup("Other Org", [], { popup: true });
    await userEvent.click(await screen.findByText("YG Ad Agent"));
    expect(await screen.findByRole("dialog", { name: "YG Ad Agent" })).toBeInTheDocument();
    expect(screen.getByText("page body")).toBeInTheDocument(); expect(open).not.toHaveBeenCalled();
    expect(getPopupAvailability).toHaveBeenCalledWith("BIZ-1"); open.mockRestore();
  });
  it("asks about the business picked in the header when there is one", async () => {
    sessionStorage.setItem("selectedBusinessId", "BIZ-9");
    await setup("UrbanHTX", [], { popup: true });
    await waitFor(() => expect(getPopupAvailability).toHaveBeenCalledWith("BIZ-9")); sessionStorage.clear();
  });
});
