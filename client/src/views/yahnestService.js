import {normalizeOrg} from "./navAccess";

// YahNest Ads in the Tabs Services list (spec .kiro/specs/yahnest-ad-integration, plugins-page version 1).
// Client only: YahNest keeps its own sign-in (invite-only for now), so this entry opens the YahNest site in a new tab.
// Limited to the UrbanHTX organization for now (the partner integration is not public yet).
export const YAHNEST_SERVICE_ID = "yahnestAds";
export const YAHNEST_SITE_URL = "https://yg.keeptabs.app";
const YAHNEST_ORG = "UrbanHTX";

export const isYahNestVisible = ({userOrgName} = {}) => normalizeOrg(userOrgName) === normalizeOrg(YAHNEST_ORG);

/**
 * Adds (or normalizes) the YahNest Ads entry for UrbanHTX; returns the list untouched for everyone else.
 * `subscribed` comes from the backend entitlement when it reports one, otherwise false.
 */
export const withYahNestService = (services, {userOrgName, meta = {}} = {}) => {
  if (!isYahNestVisible({userOrgName})) {
    return services.some((s) => s.id === YAHNEST_SERVICE_ID) ? services.filter((s) => s.id !== YAHNEST_SERVICE_ID) : services;
  }
  const existing = services.find((s) => s.id === YAHNEST_SERVICE_ID);
  const entry = {
    type: "contract", status: "available", pricing: "", ...meta, ...(existing || {}),
    id: YAHNEST_SERVICE_ID, name: "YahNest Ads", subscribed: !!(existing && existing.subscribed),
    external: true, path: YAHNEST_SITE_URL,
  };
  return [...services.filter((s) => s.id !== YAHNEST_SERVICE_ID), entry];
};

export const openYahNest = (open = window.open) => open(YAHNEST_SITE_URL, "_blank", "noopener,noreferrer");
