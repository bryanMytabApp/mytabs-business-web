import React from "react";
import { render, screen, waitFor, fireEvent, act, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("../../services/experienceService", () => ({
  getLiveStats: jest.fn(),
  triggerDraw: jest.fn(),
  getEntries: jest.fn(),
  getTimeline: jest.fn(),
  getDrawings: jest.fn(),
  getInstance: jest.fn(),
  updateInstance: jest.fn(),
}));

jest.mock("../../services/authService", () => ({
  getToken: jest.fn(),
}));

import RaffleLiveDashboard from "./RaffleLiveDashboard";
import {
  getLiveStats,
  triggerDraw,
  getEntries,
  getTimeline,
  getDrawings,
  getInstance,
} from "../../services/experienceService";

// ─── Helpers ────────────────────────────────────────────────────────────────────

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));

const renderComponent = () =>
  render(
    <MemoryRouter initialEntries={["/admin/my-events/evt-123/experiences/exp-456/live"]}>
      <Routes>
        <Route path="/admin/my-events/:eventId/experiences/:experienceId/live" element={<RaffleLiveDashboard />} />
      </Routes>
    </MemoryRouter>
  );

const mockStatsResponse = (overrides = {}) => ({
  status: 200,
  headers: {},
  data: {
    data: {
      totalEntries: 42,
      uniqueParticipants: 28,
      entriesLast5Min: 5,
      state: "Live",
      experienceName: "Big Prize Raffle",
      potAmount: 0,
      raffleType: null,
      currency: "USD",
      ...overrides,
    },
  },
});

const empty = () => ({ data: { data: [] } });

function setupDefaultMocks(statsOverrides = {}) {
  getLiveStats.mockResolvedValue(mockStatsResponse(statsOverrides));
  getTimeline.mockResolvedValue(empty());
  getDrawings.mockResolvedValue(empty());
  getEntries.mockResolvedValue(empty());
  getInstance.mockResolvedValue({ data: { data: { config: {} } } });
}

/** Render with default data and wait for the dashboard header. */
async function renderLoaded(statsOverrides = {}) {
  setupDefaultMocks(statsOverrides);
  renderComponent();
  await screen.findByText("Live Dashboard");
}

/**
 * The desktop sidebar holds the dashboard actions (Trigger Draw, Participants,
 * Timeline, View Config, Refresh). Its labels are plain text, so the first
 * match for an action label is the sidebar item.
 */
const sidebarItem = (label) => screen.getAllByText(label)[0];

/** Metric card value for a label (value sits right above the label). */
const metricValue = (label) => screen.getByText(label).previousSibling.textContent;

// ─── Smoke Tests ────────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Smoke Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders a loading spinner while stats load", () => {
    getLiveStats.mockReturnValue(new Promise(() => {}));
    getTimeline.mockReturnValue(new Promise(() => {}));
    getDrawings.mockReturnValue(new Promise(() => {}));
    getInstance.mockReturnValue(new Promise(() => {}));
    renderComponent();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders the Live Dashboard header and LIVE chip after loading", async () => {
    await renderLoaded();
    expect(screen.getByText("LIVE")).toBeInTheDocument();
  });

  it("renders all five metric card labels", async () => {
    await renderLoaded();
    ["Total Entries", "Unique Participants", "Entries / 5 min", "Raffle Starts", "Raffle Ends"].forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it("renders the experience name in the subtitle", async () => {
    await renderLoaded({ experienceName: "VIP Giveaway" });
    expect(screen.getByText(/VIP Giveaway — Real-time monitoring/)).toBeInTheDocument();
  });

  it("shows the engagement code from live stats", async () => {
    await renderLoaded({ engagementCode: "ENG-ABCD-1234" });
    expect(screen.getByText("ENG-ABCD-1234")).toBeInTheDocument();
  });

  it("derives an engagement code from the experience id when none is provided", async () => {
    await renderLoaded();
    expect(screen.getByText("ENG-EXP4-56")).toBeInTheDocument();
  });

  it("renders the sidebar actions", async () => {
    await renderLoaded();
    ["Trigger Draw", "Participants", "Timeline", "View Config", "Refresh"].forEach((label) => {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    });
  });

  it("shows CLOSED and analytics/report actions when the raffle is closed", async () => {
    await renderLoaded({ state: "Closed" });
    expect(screen.getByText("CLOSED")).toBeInTheDocument();
    expect(screen.queryByText("Trigger Draw")).not.toBeInTheDocument();

    fireEvent.click(sidebarItem("View Analytics"));
    expect(mockNavigate).toHaveBeenCalledWith("/admin/my-events/evt-123/experiences/exp-456/analytics");

    fireEvent.click(sidebarItem("View Report"));
    expect(mockNavigate).toHaveBeenCalledWith("/admin/my-events/evt-123/experiences/exp-456/drawings");
  });
});

// ─── Stats Display ──────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Stats Display", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("displays total entries, unique participants, and entries per 5 min from the API", async () => {
    await renderLoaded({ totalEntries: 99, uniqueParticipants: 61, entriesLast5Min: 7 });
    expect(metricValue("Total Entries")).toBe("99");
    expect(metricValue("Unique Participants")).toBe("61");
    expect(metricValue("Entries / 5 min")).toBe("7");
  });

  it("shows a dash when stats fields are null or missing", async () => {
    await renderLoaded({ totalEntries: null, uniqueParticipants: undefined, entriesLast5Min: null });
    expect(metricValue("Total Entries")).toBe("—");
    expect(metricValue("Unique Participants")).toBe("—");
    expect(metricValue("Entries / 5 min")).toBe("—");
    // No start or end time either
    expect(metricValue("Raffle Starts")).toBe("—");
    expect(metricValue("Raffle Ends")).toBe("—");
  });

  it("counts down to the start time when the raffle has not started", async () => {
    await renderLoaded({ startsAt: new Date(Date.now() + 2 * 3600000).toISOString() });
    await waitFor(() => expect(metricValue("Raffle Starts")).toMatch(/^\d+h \d+m \d+s$/));
  });

  it("shows 'Started' once the start time has passed", async () => {
    await renderLoaded({ startsAt: new Date(Date.now() - 60000).toISOString() });
    await waitFor(() => expect(metricValue("Raffle Starts")).toBe("Started"));
  });

  it("shows 'Waiting…' for the end countdown until the raffle starts", async () => {
    await renderLoaded({
      startsAt: new Date(Date.now() + 3600000).toISOString(),
      endsAt: new Date(Date.now() + 7200000).toISOString(),
    });
    await waitFor(() => expect(metricValue("Raffle Ends")).toBe("Waiting…"));
  });

  it("counts down to the end time once the raffle has started", async () => {
    await renderLoaded({
      startsAt: new Date(Date.now() - 60000).toISOString(),
      endsAt: new Date(Date.now() + 30 * 60000).toISOString(),
    });
    await waitFor(() => expect(metricValue("Raffle Ends")).toMatch(/^\d+m \d+s$/));
  });

  it("shows 'Ended' when the raffle is closed", async () => {
    await renderLoaded({ state: "Closed", endsAt: new Date(Date.now() + 3600000).toISOString() });
    await waitFor(() => expect(metricValue("Raffle Ends")).toBe("Ended"));
  });

  it("uses the instance start date when live stats do not include one", async () => {
    setupDefaultMocks();
    getInstance.mockResolvedValue({
      data: { data: { config: { entryWindowStart: new Date(Date.now() - 60000).toISOString() } } },
    });
    renderComponent();
    await screen.findByText("Live Dashboard");
    await waitFor(() => expect(metricValue("Raffle Starts")).toBe("Started"));
  });
});

// ─── Pot Ticker ─────────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Pot Ticker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the pot ticker for a 50/50 raffle", async () => {
    await renderLoaded({ potAmount: 50000, raffleType: "50/50" });
    expect(screen.getByText("50/50 Pot")).toBeInTheDocument();
  });

  it("renders the pot ticker for a Progressive raffle", async () => {
    await renderLoaded({ potAmount: 100000, raffleType: "Progressive" });
    expect(screen.getByText("Progressive Jackpot")).toBeInTheDocument();
  });

  it("does not render the pot ticker when potAmount is 0", async () => {
    await renderLoaded({ potAmount: 0, raffleType: "50/50" });
    expect(screen.queryByText("50/50 Pot")).not.toBeInTheDocument();
  });

  it("does not render the pot ticker when potAmount is null", async () => {
    await renderLoaded({ potAmount: null, raffleType: "Progressive" });
    expect(screen.queryByText("Progressive Jackpot")).not.toBeInTheDocument();
  });
});

// ─── Drawing Controls ───────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Drawing Controls", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("opens the confirmation dialog with the entry count when Trigger Draw is clicked", async () => {
    await renderLoaded({ totalEntries: 42 });
    fireEvent.click(sidebarItem("Trigger Draw"));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/select a winner from 42 entries/)).toBeInTheDocument();
  });

  it("does not open the dialog when the raffle is not Live", async () => {
    await renderLoaded({ state: "Paused" });
    fireEvent.click(sidebarItem("Trigger Draw"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not open the dialog when there are no entries", async () => {
    await renderLoaded({ totalEntries: 0 });
    fireEvent.click(sidebarItem("Trigger Draw"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the dialog without drawing when Cancel is clicked", async () => {
    await renderLoaded();
    fireEvent.click(sidebarItem("Trigger Draw"));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(triggerDraw).not.toHaveBeenCalled();
  });

  it("calls triggerDraw and refreshes stats, timeline, and winners on confirmation", async () => {
    await renderLoaded();
    triggerDraw.mockResolvedValue({ data: { success: true } });
    const statsCalls = getLiveStats.mock.calls.length;
    const timelineCalls = getTimeline.mock.calls.length;
    const drawingsCalls = getDrawings.mock.calls.length;

    fireEvent.click(sidebarItem("Trigger Draw"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Trigger Draw" }));

    await waitFor(() => expect(triggerDraw).toHaveBeenCalledWith("evt-123", "exp-456"));
    await waitFor(() => {
      expect(getLiveStats.mock.calls.length).toBeGreaterThan(statsCalls);
      expect(getTimeline.mock.calls.length).toBeGreaterThan(timelineCalls);
      expect(getDrawings.mock.calls.length).toBeGreaterThan(drawingsCalls);
    });
  });

  it("offers Trigger Manual Draw in the mobile menu", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByTestId("MoreVertIcon").closest("button"));
    expect(await screen.findByRole("menuitem", { name: "Trigger Manual Draw" })).toBeInTheDocument();
  });
});

// ─── Entry Search ───────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Entry Search", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the search input", async () => {
    await renderLoaded();
    expect(screen.getByPlaceholderText("Search by name or entry code...")).toBeInTheDocument();
  });

  it("searches entries and shows the results", async () => {
    await renderLoaded();
    getEntries.mockResolvedValue({
      data: { data: [{ entryId: "e1", attendeeName: "Jane Smith", entryCode: "ABC123", channel: "qr-code", status: "valid" }] },
    });

    fireEvent.change(screen.getByPlaceholderText("Search by name or entry code..."), { target: { value: "Jane" } });

    await waitFor(() =>
      expect(getEntries).toHaveBeenCalledWith("evt-123", "exp-456", { search: "Jane", limit: 50 })
    );
    expect(await screen.findByText("Search Results (1)")).toBeInTheDocument();
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.getByText("Code: ABC123 · qr-code")).toBeInTheDocument();
  });
});

// ─── Timeline ───────────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Timeline", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows the empty state when no timeline events exist", async () => {
    await renderLoaded();
    fireEvent.click(sidebarItem("Timeline"));
    expect(await screen.findByText("No activity yet")).toBeInTheDocument();
  });

  it("renders timeline events when present", async () => {
    setupDefaultMocks();
    getTimeline.mockResolvedValue({
      data: {
        data: [
          { eventId: "t1", actionType: "entry", message: "Jane entered the raffle", timestamp: new Date().toISOString() },
          { eventId: "t2", actionType: "draw", message: "Drawing completed", timestamp: new Date().toISOString() },
        ],
      },
    });
    renderComponent();
    await screen.findByText("Live Dashboard");

    fireEvent.click(sidebarItem("Timeline"));
    expect(await screen.findByText("Jane entered the raffle")).toBeInTheDocument();
    expect(screen.getByText("Drawing completed")).toBeInTheDocument();
  });
});

// ─── Winners ────────────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Winners", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not show the winners section when there are no drawings", async () => {
    await renderLoaded();
    expect(screen.queryByText(/^Winners?$/)).not.toBeInTheDocument();
  });

  it("renders the winner from drawing history", async () => {
    setupDefaultMocks();
    getDrawings.mockResolvedValue({
      data: { data: [{ winners: [{ entryId: "w1", attendeeName: "Alice Winner", email: "alice@example.com", claimStatus: "Claimed" }] }] },
    });
    renderComponent();

    expect(await screen.findByText("Alice Winner")).toBeInTheDocument();
    expect(screen.getByText("Winner")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByText("Claimed")).toBeInTheDocument();
  });

  it("renders winners from multiple drawings", async () => {
    setupDefaultMocks();
    getDrawings.mockResolvedValue({
      data: {
        data: [
          { winners: [{ entryId: "w1", attendeeName: "Alice Winner" }] },
          { winners: [{ entryId: "w2", attendeeName: "Bob Winner" }] },
        ],
      },
    });
    renderComponent();

    expect(await screen.findByText("Alice Winner")).toBeInTheDocument();
    expect(screen.getByText("Bob Winner")).toBeInTheDocument();
    expect(screen.getByText("Winners")).toBeInTheDocument();
    expect(screen.getAllByText("Pending")).toHaveLength(2);
  });
});

// ─── Participants Panel ─────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Participants Panel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches and displays participants when the panel is opened", async () => {
    await renderLoaded();
    getEntries.mockResolvedValue({
      data: { data: [{ entryId: "p1", attendeeName: "Pat Participant", email: "pat@example.com", channel: "in-app" }] },
    });

    fireEvent.click(sidebarItem("Participants"));

    await waitFor(() => expect(getEntries).toHaveBeenCalledWith("evt-123", "exp-456", { limit: 200 }));
    expect(await screen.findByText("Pat Participant")).toBeInTheDocument();
    expect(screen.getByText("pat@example.com")).toBeInTheDocument();
    expect(screen.getAllByText("Hide Participants").length).toBeGreaterThan(0);
  });

  it("shows an empty message when there are no participants", async () => {
    await renderLoaded();
    fireEvent.click(sidebarItem("Participants"));
    expect(await screen.findByText("No participants yet.")).toBeInTheDocument();
  });
});

// ─── Error Handling ─────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Error Handling", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows the API error message when getLiveStats fails", async () => {
    setupDefaultMocks();
    getLiveStats.mockRejectedValue({ response: { status: 500, data: { message: "Stats service unavailable" } } });
    renderComponent();
    expect(await screen.findByText("Stats service unavailable")).toBeInTheDocument();
  });

  it("shows a generic error when the response has no message", async () => {
    setupDefaultMocks();
    getLiveStats.mockRejectedValue(new Error("network"));
    renderComponent();
    expect(await screen.findByText("Failed to load stats")).toBeInTheDocument();
  });

  it("still renders when the timeline and drawings requests fail", async () => {
    setupDefaultMocks();
    getTimeline.mockRejectedValue(new Error("timeline down"));
    getDrawings.mockRejectedValue(new Error("drawings down"));
    renderComponent();

    expect(await screen.findByText("Live Dashboard")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

// ─── Polling ────────────────────────────────────────────────────────────────────

describe("RaffleLiveDashboard — Polling", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("polls stats and timeline every 5 seconds", async () => {
    setupDefaultMocks();
    renderComponent();
    await screen.findByText("Live Dashboard");
    const statsCalls = getLiveStats.mock.calls.length;
    const timelineCalls = getTimeline.mock.calls.length;

    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    expect(getLiveStats.mock.calls.length).toBe(statsCalls + 1);
    expect(getTimeline.mock.calls.length).toBe(timelineCalls + 1);
  });

  it("sends the ETag and keeps the current stats on a 304 response", async () => {
    setupDefaultMocks({ totalEntries: 42 });
    getLiveStats.mockResolvedValueOnce({ ...mockStatsResponse({ totalEntries: 42 }), headers: { etag: '"v1"' } });
    renderComponent();
    await screen.findByText("Live Dashboard");
    expect(metricValue("Total Entries")).toBe("42");

    getLiveStats.mockResolvedValue({ status: 304, headers: {}, data: null });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    const lastCall = getLiveStats.mock.calls[getLiveStats.mock.calls.length - 1];
    expect(lastCall[2].headers).toEqual({ "If-None-Match": '"v1"' });
    expect(metricValue("Total Entries")).toBe("42");
  });

  it("stops polling when unmounted", async () => {
    setupDefaultMocks();
    const { unmount } = renderComponent();
    await screen.findByText("Live Dashboard");
    unmount();
    const statsCalls = getLiveStats.mock.calls.length;

    await act(async () => {
      jest.advanceTimersByTime(15000);
    });

    expect(getLiveStats.mock.calls.length).toBe(statsCalls);
  });
});
