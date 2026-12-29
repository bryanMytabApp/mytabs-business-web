import {normalizeOrg} from "./navAccess";

// YG Ad Agent in the Tabs Services list (spec .kiro/specs/yahnest-ad-integration, plugins-page version 1).
// Client only: YG Ad Agent keeps its own sign-in (sign-up is open), so this entry opens the YG Ad Agent site in a new tab.
// Limited to the UrbanHTX organization for now (the partner integration is not public yet).
export const YAHNEST_SERVICE_ID = "yahnestAds";
export const YAHNEST_SITE_URL = "https://yg-ads.cloud";
export const YAHNEST_SIGNUP_URL = `${YAHNEST_SITE_URL}/signup`;
const YAHNEST_ORG = "UrbanHTX";

export const isYahNestVisible = ({userOrgName} = {}) => normalizeOrg(userOrgName) === normalizeOrg(YAHNEST_ORG);

/**
 * Adds (or normalizes) the YG Ad Agent entry for UrbanHTX; returns the list untouched for everyone else.
 * `subscribed` comes from the backend entitlement when it reports one, otherwise false.
 */
export const withYahNestService = (services, {userOrgName, meta = {}, popup = false} = {}) => {
  if (popup) {
    // Popup on (Requirement 27): every business, no activation, and nothing about YG here: YG's own page says it.
    const tile = {type: "contract", status: "available", pricing: "", ...meta, description: "Open YG Ad Agent", id: YAHNEST_SERVICE_ID, name: "YG Ad Agent", subscribed: false, popup: true};
    return [...services.filter((s) => s.id !== YAHNEST_SERVICE_ID), tile];
  }
  if (!isYahNestVisible({userOrgName})) {
    return services.some((s) => s.id === YAHNEST_SERVICE_ID) ? services.filter((s) => s.id !== YAHNEST_SERVICE_ID) : services;
  }
  const existing = services.find((s) => s.id === YAHNEST_SERVICE_ID);
  const entry = {
    type: "contract", status: "available", pricing: "", ...meta, ...(existing || {}),
    id: YAHNEST_SERVICE_ID, name: "YG Ad Agent", subscribed: !!(existing && existing.subscribed),
    external: true, path: YAHNEST_SITE_URL,
  };
  return [...services.filter((s) => s.id !== YAHNEST_SERVICE_ID), entry];
};

export const openYahNest = (open = window.open) => open(YAHNEST_SITE_URL, "_blank", "noopener,noreferrer");
