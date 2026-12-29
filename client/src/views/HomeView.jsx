import React, {useEffect, useMemo, useRef, useState} from "react";
import {Outlet, redirect, NavLink, useLocation, useNavigate} from "react-router-dom";
import {ReactSVG} from "react-svg";
import {getMyServices} from "../services/entitlementService";
import {getMyOrganizations} from "../services/organizationService";
import {filterNavOptions} from "./navAccess";
import {withYahNestService, openYahNest} from "./yahnestService";
import YgAdAgentPopup from "./YgAdAgentPopup/YgAdAgentPopup";
import useYgPopupAvailability from "./YgAdAgentPopup/useYgPopupAvailability";
import {resolveAccountPlanLevel} from "../utils/resolveAccountPlanLevel";
import "./HomeView.css";
import logo from "../assets/menu/HomeviewTab.svg";
import homeInactiveIcon from "../assets/menu/homeInactive.svg";
import homeActiveIcon from "../assets/menu/homeActive.svg";
import clientCatalogInactiveIcon from "../assets/menu/clientCatalogInactive.svg";
import clientCatalogActiveIcon from "../assets/menu/clientCatalogActive.svg";
import userCatalogInactiveIcon from "../assets/menu/userCatalogInactive.svg";
import userCatalogActiveIcon from "../assets/menu/userCatalogActive.svg";
import myEventsInactiveIcon from "../assets/menu/myEventsInactive.svg";
import myEventsActiveIcon from "../assets/menu/myEventsActive.svg";
import analyticsActiveIcon from "../assets/menu/analyticsActive.svg";
import analyticsInactiveIcon from "../assets/menu/analyticsInactive.svg";
import myTicketsActiveIcon from "../assets/menu/ticketActive.svg";
import myTicketsInactiveIcon from "../assets/menu/ticketInactive.svg";
import teamInactiveIcon from "../assets/menu/teamInactive.svg";
import shopActiveIcon from "../assets/menu/shopActive.svg";
import shopInactiveIcon from "../assets/menu/shopInactive.svg";
import configurationInactiveIcon from "../assets/menu/configurationInactive.svg";
import aiDiscoveryActiveIcon from "../assets/menu/aiDiscoveryActive.svg";
import aiDiscoveryInactiveIcon from "../assets/menu/aiDiscoveryInactive.svg";
import experiencesActiveIcon from "../assets/menu/experiencesActive.svg";
import experiencesInactiveIcon from "../assets/menu/experiencesInactive.svg";
import logout from "../assets/menu/logout.svg";

import {UserDataProvider} from "../utils/UserDataProvider";
import {getCookie} from "../utils/Tools.ts";
import {MTBLoading} from "../components";
import {hasMyTicketsAccess, isSuperAdmin} from "../utils/authUtils";
import SessionManager from "../components/SessionManager";
import TopHeaderProfile from "../components/TopHeaderProfile/TopHeaderProfile";
import SidebarIcon from "../components/SidebarIcon/SidebarIcon";
import "../components/TopHeaderProfile/TopHeaderProfile.css";
import ThemeToggle from "../theme/ThemeToggle";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

const options = [
  {
    path: "/admin/home",
    iconName: "home",
    icon: {
      active: homeActiveIcon,
      inactive: homeInactiveIcon,
    },
    title: "Home",
  },
  {
    path: "/admin/my-events",
    iconName: "events",
    icon: {
      active: myEventsActiveIcon,
      inactive: myEventsInactiveIcon,
    },
    title: "My Ads",
  },
  {
    path: "/admin/analytics",
    iconName: "analytics",
    icon: {
      active: analyticsActiveIcon,
      inactive: analyticsInactiveIcon,
    },
    title: "Analytics",
  },
  {
    path: "/admin/my-business",
    iconName: "business",
    icon: {
      inactive: clientCatalogInactiveIcon,
      active: clientCatalogActiveIcon,
    },
    title: "My Business",
  },
  {
    path: "/admin/my-tickets",
    iconName: "tickets",
    icon: {
      active: myTicketsActiveIcon,
      inactive: myTicketsInactiveIcon,
    },
    title: "My Tickets",
  },
  {
    path: "/admin/shop",
    iconName: "shop",
    icon: {
      active: shopActiveIcon,
      inactive: shopInactiveIcon,
    },
    title: "Shop",
    requiresServiceId: "shop",
  },
  {
    path: "/admin/organization",
    iconName: "organization",
    icon: {
      active: userCatalogActiveIcon,
      inactive: userCatalogInactiveIcon,
    },
    title: "Organization",
    requiresServiceId: "organization",
  },
  {
    path: "/admin/ai-agents",
    iconName: "ai",
    icon: {
      active: aiDiscoveryActiveIcon,
      inactive: aiDiscoveryInactiveIcon,
    },
    title: "AI Agents",
    requiresOrg: "UrbanHTX",
  },
  {
    path: "/admin/experiences",
    iconName: "engagements",
    icon: {
      active: experiencesActiveIcon,
      inactive: experiencesInactiveIcon,
    },
    title: "Engagements",
    // Visible to ALL paid plans, including Starter. The Engagement Catalog gates
    // each engagement individually (locked card → info/upgrade modal, backend 403
    // on create), so Starter can browse the catalog and discover what upgrading
    // unlocks. No plan-level gate on the nav link itself.
  },
  {
    path: "/admin/configuration",
    iconName: "configuration",
    icon: configurationInactiveIcon,
    title: "Configuration",
  },
  {
    path: "/logout",
    iconName: "logout",
    icon: logout,
    title: "Logout"
  }, 
];

export const LoaderHome = () => {
  const isLoggedIn = getCookie("token") !== null;

  if (!isLoggedIn) {
    localStorage.clear();
    sessionStorage.clear();
    return redirect("/login");
  }

  return null;
};

export default function HomeView() {
  const location = useLocation();
  const navigate = useNavigate();
  console.log('[HomeView] 🏠 RENDER — location.pathname:', location.pathname);
  const sessionManagerRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [userHasTicketAccess, setUserHasTicketAccess] = useState(false);
  const [userIsSuperAdmin, setUserIsSuperAdmin] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState("");
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const [servicesSearch, setServicesSearch] = useState("");
  const [headerServices, setHeaderServices] = useState([]);
  const [, setServicesLoading] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [userOrgName, setUserOrgName] = useState(null);
  // Resolved plan level (Starter=1 … Enterprise=4; 0 = none/unknown). Drives
  // plan-gated nav items like Engagements (Growth+). Resolved via the account's
  // subscription (handles exempt accounts, which carry a planId but no Stripe sub).
  const [planLevel, setPlanLevel] = useState(0);

  // Local UI metadata for each service (icons, descriptions, paths, etc.)
  // These fields are not returned by the API and are needed for rendering.
  const serviceUIMeta = {
    organization: { description: "Manage multiple business accounts under one payer account with centralized billing, tax settings, and member management", path: "/admin/organization", icon: userCatalogInactiveIcon, iconBg: "#E1BEE7", pricing: "Request access" },
    ticketing:    { description: "Full event ticketing system with box office, QR code scanning, attendee management, and real-time sales tracking", path: "/admin/my-tickets", icon: myTicketsInactiveIcon, iconBg: "#FFCDD2", pricing: "Included" },
    analytics:    { description: "Business performance dashboards with revenue tracking, customer insights, event metrics, and growth trends", path: "/admin/analytics", icon: analyticsInactiveIcon, iconBg: "#BBDEFB", pricing: "Included" },
    events:       { description: "Create, promote, and manage events and advertisements with scheduling, targeting, and audience reach tools", path: "/admin/my-events", icon: myEventsInactiveIcon, iconBg: "#C8E6C9", pricing: "Included" },
    business:     { description: "Manage your business profile, location, hours, photos, menus, and public-facing information", path: "/admin/my-business", icon: clientCatalogInactiveIcon, iconBg: "#FFE0B2", pricing: "Included" },
    shop:         { description: "Set up and manage your online storefront with product listings, inventory, orders, and payment processing", path: "/admin/shop", icon: shopInactiveIcon, iconBg: "#B2DFDB", pricing: "$29/month" },
    team:         { description: "Invite team members, assign roles and permissions, and manage access to your business tools", path: "/admin/configuration#team", icon: teamInactiveIcon, iconBg: "#D1C4E9", pricing: "Included" },
    configuration:{ description: "App settings, notification preferences, integrations, and account-level configuration options", path: "/admin/configuration", icon: configurationInactiveIcon, iconBg: "#CFD8DC", pricing: "Included" },
    "market-intelligence": { description: "University event intelligence platform with KPI tracking, AI recommendations, and sponsorship ROI dashboards", path: "/admin/service/market-intelligence", icon: analyticsInactiveIcon, iconBg: "#B3E5FC", pricing: "$1,299/month" },
    "ai_agent_starter": { description: "Automated AI agents that discover, extract, and create draft events from trusted sources 24/7", path: "/admin/ai-agents", icon: aiDiscoveryInactiveIcon, iconBg: "#EBF5FF", pricing: "Free" },
    "ai_agent_pro": { description: "Automated AI agents that discover, extract, and create draft events from trusted sources 24/7", path: "/admin/ai-agents", icon: aiDiscoveryInactiveIcon, iconBg: "#EBF5FF", pricing: "Free" },
    "ai_agent_enterprise": { description: "Automated AI agents that discover, extract, and create draft events from trusted sources 24/7", path: "/admin/ai-agents", icon: aiDiscoveryInactiveIcon, iconBg: "#EBF5FF", pricing: "Free" },
    yahnestAds: { description: "Turn an event into an ad with YG Ad Agent. Sign up or open it, then promote an event from its edit page", icon: analyticsInactiveIcon, iconBg: "#FFE0B2", pricing: "" },
    "experiences": { description: "Raffles, live polls, trivia, and interactive engagement tools for your events", path: "/admin/experiences", icon: experiencesInactiveIcon, iconBg: "#FFF3E0", pricing: "Included" },
  };

  // Fetch entitlements from the API on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let cancelled = false;
    const fetchServices = async () => {
      try {
        setServicesLoading(true);
        const data = await getMyServices();
        if (cancelled) return;
        const services = (data.services || []).map((svc) => {
          const meta = serviceUIMeta[svc.serviceId] || {};
          return {
            id: svc.serviceId,
            name: svc.name,
            type: svc.type,
            status: svc.status,
            subscribed: svc.subscribed,
            description: meta.description || "",
            path: meta.path || `/admin/${svc.serviceId}`,
            icon: meta.icon || null,
            iconBg: meta.iconBg || "#E0E0E0",
            pricing: svc.subscribed ? (svc.type === "free" ? "Included" : (meta.pricing || "")) : (meta.pricing || ""),
          };
        });
        // Ensure Market Intelligence always appears in the panel
        if (!services.find((s) => s.id === "market-intelligence")) {
          const miMeta = serviceUIMeta["market-intelligence"];
          services.push({
            id: "market-intelligence",
            name: "Market Intelligence",
            type: "paid",
            status: "available",
            subscribed: false,
            description: miMeta.description,
            path: miMeta.path,
            icon: miMeta.icon,
            iconBg: miMeta.iconBg,
            pricing: miMeta.pricing,
          });
        }
        // Consolidate all ai_agent_* entries into a single "AI Agents" entry.
        // AI Agent access is now plan-based (included with subscription), not a separate purchase.
        // Remove individual ai_agent_* entries
        const filteredServices = services.filter((s) => !(s.id && s.id.startsWith("ai_agent_")));
        // Add single consolidated AI Agents entry
        const aiMeta = serviceUIMeta["ai_agent_starter"];
        filteredServices.push({
          id: "ai_agents",
          name: "AI Agents",
          type: "included",
          status: "active",
          subscribed: true,
          description: aiMeta.description,
          path: aiMeta.path,
          icon: aiMeta.icon,
          iconBg: aiMeta.iconBg,
          pricing: "Included",
        });
        setHeaderServices(filteredServices);
      } catch (error) {
        console.error("Failed to load entitlements:", error);
        // On error, leave headerServices empty so the UI degrades gracefully
      } finally {
        if (!cancelled) setServicesLoading(false);
      }
    };
    fetchServices();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch user's organization to gate org-restricted nav items
  useEffect(() => {
    let cancelled = false;
    const fetchOrg = async () => {
      try {
        const res = await getMyOrganizations();
        if (cancelled) return;
        const orgs = res?.data?.organizations || res?.data || [];
        if (orgs.length > 0) {
          setUserOrgName(orgs[0].name || null);
        }
      } catch {
        // Not in an org — that's fine
      }
    };
    fetchOrg();
    return () => { cancelled = true; };
  }, []);

  // Resolve the account's plan level so plan-gated nav items (e.g. Engagements =
  // Growth+, level >= 2) show for the right plans — INCLUDING exempt accounts. Uses
  // the shared resolver (same logic PlanLevelRouteGuard uses) so the nav item and the
  // route admit identically. On failure planLevel stays 0 (plan-gated items hidden).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const lvl = await resolveAccountPlanLevel();
      if (!cancelled && Number.isFinite(lvl) && lvl > 0) setPlanLevel(lvl);
    })();
    return () => { cancelled = true; };
  }, []);

  const ygPopup = useYgPopupAvailability();
  const [ygPopupOpen, setYgPopupOpen] = useState(false);
  // The old service page address opens the popup over Home.
  useEffect(() => {
    if (ygPopup.available && location.pathname === "/admin/service/yahnestAds") {
      setYgPopupOpen(true);
      navigate("/admin/home", {replace: true});
    }
  }, [ygPopup.available, location.pathname, navigate]);

  const openService = (s) => {
    if (s.popup) {
      setYgPopupOpen(true);
    } else if (s.external && s.subscribed) {
      openYahNest();
    } else if (s.subscribed) {
      navigate(s.path);
    } else {
      navigate(`/admin/service/${s.id}`);
    }
  };

  // YG Ad Agent: the UrbanHTX organization only until the popup is on, then every business (see yahnestService.js).
  const uiServices = useMemo(
    () => withYahNestService(headerServices, {userOrgName, meta: serviceUIMeta.yahnestAds, popup: ygPopup.available}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [headerServices, userOrgName, ygPopup.available]
  );

  const searchResults = headerSearch.trim()
    ? uiServices.filter((s) =>
        s.name.toLowerCase().includes(headerSearch.toLowerCase()) ||
        s.description.toLowerCase().includes(headerSearch.toLowerCase())
      )
    : [];

  // Check ticket access and super admin status on component mount
  useEffect(() => {
    const checkTicketAccess = () => {
      const hasAccess = hasMyTicketsAccess();
      setUserHasTicketAccess(hasAccess);
      console.log('🎫 User has My Tickets access:', hasAccess);
    };

    const checkSuperAdmin = () => {
      const isAdmin = isSuperAdmin();
      setUserIsSuperAdmin(isAdmin);
      console.log('👑 User is super admin:', isAdmin);
    };

    checkTicketAccess();
    checkSuperAdmin();
  }, []);

  // Get user role from token
  const getUserRole = () => {
    try {
      const idToken = localStorage.getItem('idToken');
      if (!idToken) return null;
      
      const tokenPayload = JSON.parse(atob(idToken.split('.')[1]));
      return tokenPayload['custom:role'];
    } catch (error) {
      console.error('Error parsing token:', error);
      return null;
    }
  };

  // Filter options based on user access. The gating logic is a pure, unit-tested
  // function (see navAccess.js) so the Subscribe/pricing plan packaging and the nav
  // stay in sync. Engagements are gated by plan level (Growth+), not UrbanHTX org.
  const getFilteredOptions = () => {
    const userRole = getUserRole();
    const isVerifier = userRole === 'verifier' || userRole === 'scanner';

    console.log('🔐 User role:', userRole, 'isVerifier:', isVerifier);

    return filterNavOptions(options, {
      isVerifier,
      userHasTicketAccess,
      headerServices,
      userOrgName,
      planLevel,
    });
  };

  const handleExpand = () => {
    setIsExpanded(!isExpanded);
  };

  const logoutFn = () => {
    setIsLoading(true);
    sessionManagerRef.current?.clearAllTimers();
    localStorage.clear();
    sessionStorage.clear();
    setTimeout(() => {
      setIsLoading(false);
      navigate("/login");
    }, 1000);
  };

  useEffect(() => {
    const selectedMenuOption = options.find(
      (x) => x.path.substring(1) === location.pathname.split("/")[1].split("-")
    );
    const title = ["My Tabs", selectedMenuOption?.title, ...location.pathname.split("/").slice(2)];
    document.title = title.filter((x) => x).join(" - ");
  }, [location.pathname]);

  // On mobile (<= 768px), the sidebar is an overlay drawer. Auto-close it
  // whenever the route changes so a tap on a nav link closes the drawer
  // (otherwise it stays open covering the page the user just navigated to).
  // On desktop the sidebar's open/closed state is just a width toggle, so
  // we leave it alone there.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) {
      setIsExpanded(false);
    }
  }, [location.pathname]);

  return (
    <UserDataProvider>
      <SessionManager ref={sessionManagerRef} />
      {isLoading ? (
        <MTBLoading />
      ) : (
        <div className='HomeView'>
          {/* Mobile-only backdrop. Visible when the drawer is open on small
              viewports; tapping it closes the drawer. CSS hides it ≥ 769px. */}
          {isExpanded && (
            <div
              className='SidebarBackdrop'
              onClick={() => setIsExpanded(false)}
              aria-hidden="true"
            />
          )}
          <div className={isExpanded ? "Sidebar-expanded" : "Sidebar"}>
            <div className='Menu'>
              <div id='Menu-option-logo' style={{flex: 1}} onClick={handleExpand}>
                <img src={logo} alt='logo' width='30' />
                {isExpanded && (
                  <div
                    style={{
                      fontFamily: "Outfit",
                      fontWeight: 700,
                      alignSelf: "center",
                      fontSize: "24px",
                    }}>
                    keeptabs
                  </div>
                )}
              </div>
              <div
                style={{
                  fontFamily: "Poppins",
                  flex: 5,
                  backgroundColor: "var(--ktd-panel, white)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-evenly",
                  gap: "10px",
                  padding: "8px",
                  marginTop: "8px",
                  borderRadius: "10px",
                }}
              >
                {getFilteredOptions().map((item) => {
                    const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
                    return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={() => `Menu-option-expanded${active ? " is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      title={isExpanded ? undefined : item.title}
                      children={() => (
                        <>
                          <div><SidebarIcon name={item.iconName} /></div>
                          {isExpanded && <span style={{marginLeft: "8px"}}>{item.title}</span>}
                        </>
                      )}
                    />
                    );
                  })}
              </div>
              <div style={{display: "flex", flex: 4}}></div>

              <div
                style={{
                  display: "flex",
                  flex: 3,
                  paddingTop: "16px",
                  alignContent: "center",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    backgroundColor: "var(--ktd-panel, white)",
                    display: "flex",
                    flexDirection: "column-reverse",
                    justifyContent: "normal",
                    gap: "10px",
                    padding: "8px",
                    borderRadius: "10px",
                  }}>
                  <div
                    onClick={() => setShowLogoutConfirm(true)}
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      borderRadius: "10px",
                    }}
                    className="Menu-option-expanded"
                    title={isExpanded ? undefined : options[options.length - 1].title}
                  >
                    <div><SidebarIcon name="logout" /></div>
                    {isExpanded && (
                      <span style={{marginLeft: "8px", fontWeight: 500}}>
                        {options[options.length - 1].title}
                      </span>
                    )}
                  </div>

                  {!getUserRole() || (getUserRole() !== 'verifier' && getUserRole() !== 'scanner') ? (
                    <>
                      <NavLink
                        key="/admin/configuration"
                        style={{
                          fontFamily: "Poppins",
                          fontWeight: 500,
                        }}
                        className={({isActive}) => `Menu-option-expanded${isActive ? " is-active" : ""}`}
                        title={isExpanded ? undefined : "Configuration"}
                        to="/admin/configuration"
                        children={() => (
                          <>
                            <div><SidebarIcon name="configuration" /></div>
                            {isExpanded && (
                              <span style={{marginLeft: "8px", fontWeight: 500}}>
                                Configuration
                              </span>
                            )}
                          </>
                        )}
                      />
                    </>
                  ) : null}
                  {userIsSuperAdmin && (
                    <NavLink
                      key="/admin/admin-portal"
                      style={{
                        fontFamily: "Poppins",
                        fontWeight: 500,
                      }}
                      className={({isActive}) => `Menu-option-expanded${isActive ? " is-active" : ""}`}
                      title={isExpanded ? undefined : "Admin Portal"}
                      to="/admin/admin-portal"
                      children={() => (
                        <>
                          <div><SidebarIcon name="admin" /></div>
                          {isExpanded && (
                            <span style={{marginLeft: "8px", fontWeight: 500}}>
                              Admin Portal
                            </span>
                          )}
                        </>
                      )}
                    />
                  )}
                  <div
                    style={{
                      height: "1px",
                      backgroundColor: "#71727255",
                    }}></div>
                </div>
              </div>
            </div>
          </div>
          <div className='View'>
            <div className='TopHeader'>
              <div className='TopHeaderLeft'>
                <button
                  className='TopHeaderHamburger'
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  aria-label={isExpanded ? "Close menu" : "Open menu"}
                  aria-expanded={isExpanded}
                >
                  <span className='TopHeaderHamburgerBars' aria-hidden="true">
                    <span></span><span></span><span></span>
                  </span>
                </button>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <button
                    className='TopHeaderServicesBtn'
                    onClick={() => setServicesOpen((prev) => !prev)}
                    title="Tabs Services"
                  >
                    <span>⊞</span>
                  </button>
                  {servicesOpen && (
                    <>
                      <div className='TopHeaderSearchOverlay' onClick={() => setServicesOpen(false)} />
                      <div className='TopHeaderServicesDropdown'>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid var(--ktd-line, #f0f0f0)" }}>
                          <span style={{ fontFamily: "Outfit", fontSize: 16, fontWeight: 600, color: "var(--ktd-ink, #1a1a1a)" }}>Tabs Services</span>
                          <button onClick={() => setServicesOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ktd-ink-soft, #71727A)", fontSize: 18 }}>✕</button>
                        </div>
                        <div style={{ padding: "8px 16px" }}>
                          <div className='TopHeaderSearch' style={{ margin: 0, maxWidth: "100%", minWidth: 0 }}>
                            <span className='TopHeaderSearchIcon'>🔍</span>
                            <input
                              className='TopHeaderSearchInput'
                              placeholder="Search services..."
                              value={servicesSearch}
                              onChange={(e) => setServicesSearch(e.target.value)}
                              autoFocus
                            />
                          </div>
                        </div>
                        <div style={{ maxHeight: 400, overflowY: "auto", padding: "8px 0" }}>
                          {(() => {
                            const filtered = uiServices.filter((s) => {
                              if (!servicesSearch.trim()) return true;
                              const q = servicesSearch.toLowerCase();
                              return s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
                            });
                            const categories = [...new Set(filtered.map((s) => {
                              if (["organization", "business", "team"].includes(s.id)) return "Management";
                              if (["ticketing", "shop"].includes(s.id)) return "Sales";
                              if (["events", "ai_agents", "yahnestAds"].includes(s.id)) return "Marketing";
                              if (["analytics", "market-intelligence"].includes(s.id)) return "Insights";
                              if (["experiences"].includes(s.id)) return "Engagement";
                              return "Settings";
                            }))];
                            const getCategory = (s) => {
                              if (["organization", "business", "team"].includes(s.id)) return "Management";
                              if (["ticketing", "shop"].includes(s.id)) return "Sales";
                              if (["events", "ai_agents", "yahnestAds"].includes(s.id)) return "Marketing";
                              if (["analytics", "market-intelligence"].includes(s.id)) return "Insights";
                              if (["experiences"].includes(s.id)) return "Engagement";
                              return "Settings";
                            };
                            return categories.map((cat) => (
                              <div key={cat}>
                                <div style={{ fontFamily: "Outfit", fontSize: 11, fontWeight: 600, color: "var(--ktd-ink-soft, #71727A)", textTransform: "uppercase", letterSpacing: 0.5, padding: "8px 16px 4px" }}>{cat}</div>
                                {filtered.filter((s) => getCategory(s) === cat).map((s) => (
                                  <button
                                    key={s.id}
                                    className='TopHeaderSearchResult'
                                    style={{ margin: "0 8px 4px", width: "calc(100% - 16px)", borderRadius: 8 }}
                                    onClick={() => {
                                      openService(s);
                                      setServicesOpen(false);
                                      setServicesSearch("");
                                    }}
                                  >
                                    <div className='TopHeaderSearchResultIcon' style={{ background: s.iconBg }}>
                                      <ReactSVG src={s.icon} style={{ width: 20, height: 20 }} />
                                    </div>
                                    <div className='TopHeaderSearchResultInfo'>
                                      <span className='TopHeaderSearchResultName'>{s.name}</span>
                                      <span className='TopHeaderSearchResultDesc'>{s.description}</span>
                                    </div>
                                    {s.subscribed && (
                                      <span style={{ marginLeft: "auto", fontSize: 11, fontFamily: "Outfit", fontWeight: 600, color: "color-mix(in srgb, #2E7D32 var(--ktd-text-mix, 100%), #fff)", background: "color-mix(in srgb, #E8F5E9 var(--ktd-tint, 100%), var(--ktd-panel, #fff))", padding: "2px 8px", borderRadius: 4, whiteSpace: "nowrap" }}>Active</span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            ));
                          })()}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className='TopHeaderSearch'>
                <span className='TopHeaderSearchIcon'>🔍</span>
                <input
                  className='TopHeaderSearchInput'
                  placeholder="Search services, features..."
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  onFocus={() => setHeaderSearchOpen(true)}
                />
                {headerSearch && (
                  <button
                    className='TopHeaderSearchClear'
                    onClick={() => { setHeaderSearch(""); setHeaderSearchOpen(false); }}
                  >
                    ✕
                  </button>
                )}
                <span className='TopHeaderShortcut'>[Alt+S]</span>
                {headerSearchOpen && headerSearch.trim() && (
                  <>
                    <div className='TopHeaderSearchOverlay' onClick={() => setHeaderSearchOpen(false)} />
                    <div className='TopHeaderSearchDropdown'>
                      <div className='TopHeaderSearchSidebar'>
                        <button className='TopHeaderSearchSidebarItem TopHeaderSearchSidebarItemActive'>Services</button>
                        <a
                          className='TopHeaderSearchSidebarItem'
                          href="https://help.keeptabs.app"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setHeaderSearchOpen(false)}
                        >
                          Documentation ↗
                        </a>
                      </div>
                      <div className='TopHeaderSearchResults'>
                        <h3 className='TopHeaderSearchResultsTitle'>Services</h3>
                        {searchResults.length > 0 ? (
                          searchResults.map((s) => (
                            <button
                              key={s.id}
                              className='TopHeaderSearchResult'
                              onClick={() => {
                                openService(s);
                                setHeaderSearch("");
                                setHeaderSearchOpen(false);
                              }}
                            >
                              <div className='TopHeaderSearchResultIcon' style={{ background: s.iconBg }}>
                                <ReactSVG src={s.icon} style={{ width: 22, height: 22 }} />
                              </div>
                              <div className='TopHeaderSearchResultInfo'>
                                <span className='TopHeaderSearchResultName'>{s.name}</span>
                                <span className='TopHeaderSearchResultDesc'>{s.description}</span>
                                <span style={{
                                  fontFamily: "Outfit",
                                  fontSize: 11,
                                  marginTop: 4,
                                  color: s.subscribed ? "color-mix(in srgb, #2E7D32 var(--ktd-text-mix, 100%), #fff)" : "#F09925",
                                  fontWeight: 500,
                                }}>
                                  {s.subscribed ? "✓ Active" : s.pricing}
                                </span>
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className='TopHeaderSearchEmpty'>No results found</div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
              <div className='TopHeaderRight'>
                <ThemeToggle />
                <TopHeaderProfile onSignOut={() => setShowLogoutConfirm(true)} />
              </div>
            </div>
            <div className='ViewContent'>
              <Outlet key={location.key} />
            </div>
          </div>
        </div>
      )}
      {ygPopupOpen && <YgAdAgentPopup open businessId={ygPopup.businessId} who={ygPopup.who} onClose={() => setYgPopupOpen(false)} />}
      <Dialog open={showLogoutConfirm} onClose={() => setShowLogoutConfirm(false)} PaperProps={{ sx: { borderRadius: '16px', padding: '8px', maxWidth: '380px', width: '100%', boxShadow: '0 20px 60px rgba(0,0,0,0.15)' } }}>
        <DialogTitle sx={{ fontFamily: 'Outfit, sans-serif', fontSize: '18px', fontWeight: 600, color: 'var(--ktd-ink, #111827)', padding: '20px 24px 8px' }}>Log Out</DialogTitle>
        <DialogContent sx={{ padding: '12px 24px' }}>
          <Typography sx={{ fontFamily: 'Outfit, sans-serif', fontSize: '14px', color: 'var(--ktd-ink-soft, #6B7280)' }}>Are you sure you want to log out?</Typography>
        </DialogContent>
        <DialogActions sx={{ padding: '12px 24px 20px', gap: '12px' }}>
          <Button
            onClick={() => setShowLogoutConfirm(false)}
            variant="outlined"
            sx={{ textTransform: 'none', fontWeight: 500, fontSize: '14px', borderRadius: '8px', padding: '8px 20px', color: 'var(--ktd-ink-soft, #6B7280)', borderColor: 'var(--ktd-line, #E5E7EB)', '&:hover': { backgroundColor: 'var(--ktd-bg, #F9FAFB)', borderColor: 'var(--ktd-line, #D1D5DB)' } }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              setShowLogoutConfirm(false);
              logoutFn();
            }}
            variant="contained"
            sx={{ textTransform: 'none', fontWeight: 600, fontSize: '14px', borderRadius: '8px', padding: '8px 20px', backgroundColor: '#4F46E5', '&:hover': { backgroundColor: '#4338CA' } }}
            disableElevation
          >
            Log Out
          </Button>
        </DialogActions>
      </Dialog>
    </UserDataProvider>
  );
}
