// BDD: YG Ad Agent as a service in the Tabs Services list (yahnest-ad-integration, plugins-page version 1).
import { YAHNEST_SERVICE_ID, YAHNEST_SITE_URL, YAHNEST_SIGNUP_URL, isYahNestVisible, withYahNestService, openYahNest } from "./yahnestService";

describe("YG Ad Agent service entry", () => {
  const base = [{ id: "shop", name: "Tabs Shops", subscribed: false }];
  const meta = { description: "d", icon: "i.svg", iconBg: "#fff" };

  it("is shown only to the UrbanHTX organization (spaces and case ignored)", () => {
    for (const org of ["UrbanHTX", "urbanhtx", "Urban HTX"]) expect(isYahNestVisible({ userOrgName: org })).toBe(true);
    for (const org of [null, undefined, "", "Other Org", "UrbanHTX Rivals"]) expect(isYahNestVisible({ userOrgName: org })).toBe(false);
  });
  it("adds one entry for UrbanHTX and leaves the list unchanged for everyone else", () => {
    const other = withYahNestService(base, { userOrgName: "Other", meta }); expect(other).toBe(base);
    const out = withYahNestService(base, { userOrgName: "UrbanHTX", meta });
    expect(out).toHaveLength(2); expect(out[1]).toMatchObject({ id: YAHNEST_SERVICE_ID, name: "YG Ad Agent", subscribed: false, external: true, path: YAHNEST_SITE_URL });
  });
  it("points sign-up at the YG sign-up page, and the Services tile says nothing about invites", () => {
    expect(YAHNEST_SIGNUP_URL).toBe("https://yg-ads.cloud/signup");
    const home = require("fs").readFileSync(require("path").join(__dirname, "HomeView.jsx"), "utf8");
    const tile = home.split("\n").find((l) => l.trim().startsWith("yahnestAds: { description:"));
    expect(tile).toContain("Turn an event into an ad with YG Ad Agent. Sign up or open it,");
    expect(tile).not.toMatch(/invit/i);
  });
  it("uses the entitlement the backend reports, and never adds it twice", () => {
    const withEnt = [...base, { id: "yahnestAds", name: "YG Ad Agent", subscribed: true, status: "active" }];
    const out = withYahNestService(withEnt, { userOrgName: "UrbanHTX", meta });
    expect(out.filter((s) => s.id === "yahnestAds")).toHaveLength(1); expect(out.find((s) => s.id === "yahnestAds")).toMatchObject({ subscribed: true, external: true, path: YAHNEST_SITE_URL });
  });
  it("hides a backend yahnestAds entry from everyone outside UrbanHTX", () => {
    const withEnt = [...base, { id: "yahnestAds", name: "YG Ad Agent", subscribed: true }];
    expect(withYahNestService(withEnt, { userOrgName: "Other", meta }).some((s) => s.id === "yahnestAds")).toBe(false);
  });
  it("opens the YG Ad Agent site in a new tab without giving it a link back", () => {
    const open = jest.fn(); openYahNest(open); expect(open).toHaveBeenCalledWith("https://yg-ads.cloud", "_blank", "noopener,noreferrer");
  });
});
