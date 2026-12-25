// Validates Requirements 1.1, 12.2 (yahnest-ad-integration)
// Given an organizer opens an existing event, When the page loads, Then the form still renders and the Promote card gets the event owner and id.
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import EventEditNew from "./EventEditNew";
import { getEvent } from "../../services/eventService";
import { getMyOrganizations } from "../../services/organizationService";

jest.mock("../../services/eventService", () => ({ getEvent: jest.fn() }));
jest.mock("../../services/organizationService", () => ({ getMyOrganizations: jest.fn(), getOrganizationBusinesses: jest.fn() }));
jest.mock("../../utils/common", () => ({ getEventPicture: () => "pic.png" }));
jest.mock("./EventCreateNew", () => (props) => <div data-testid="form">form for {props.eventId}</div>);
jest.mock("./PromoteWithYahNest", () => (props) => <div data-testid="promote">promote {props.eventUserId}/{props.eventId}</div>);
jest.mock("react-router-dom", () => ({ useParams: () => ({ eventId: "e1" }), useNavigate: () => jest.fn() }));
jest.mock("react-toastify", () => ({ toast: { error: jest.fn() } }));

const jwt = (payload) => `h.${btoa(JSON.stringify(payload))}.s`;

const renderPage = () => render(<EventEditNew />);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem("idToken", jwt({ "custom:user_id": "u1" }));
  getMyOrganizations.mockResolvedValue({ data: [] });
  getEvent.mockResolvedValue({ data: { _id: "e1", userId: "owner-9", name: "FNL", startDate: "2027-01-15T20:00:00Z" } });
});
afterEach(() => localStorage.clear());

describe("EventEditNew with the YG Ad Agent card", () => {
  it("renders the existing form and the Promote card with the event owner id", async () => {
    renderPage();
    expect(await screen.findByTestId("form")).toHaveTextContent("form for e1");
    await waitFor(() => expect(screen.getByTestId("promote")).toHaveTextContent("promote owner-9/e1"));
  });
});
