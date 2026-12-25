// Given an event with a free ticket was saved, When the organizer opens it to edit,
// Then the ticket still costs $0 (the Free price field is locked, so a blank could not be fixed by hand).
import React from "react";
import { render, screen } from "@testing-library/react";
import EventEditNew from "./EventEditNew";
import { getEvent } from "../../services/eventService";
import { getMyOrganizations } from "../../services/organizationService";

jest.mock("../../services/eventService", () => ({ getEvent: jest.fn() }));
jest.mock("../../services/organizationService", () => ({ getMyOrganizations: jest.fn(), getOrganizationBusinesses: jest.fn() }));
jest.mock("../../utils/common", () => ({ getEventPicture: () => "pic.png" }));
jest.mock("./EventCreateNew", () => (props) => <div data-testid="prices">{JSON.stringify(props.editData.tickets.map((t) => t.price))}</div>);
jest.mock("./PromoteWithYahNest", () => () => null);
jest.mock("react-router-dom", () => ({ useParams: () => ({ eventId: "e1" }), useNavigate: () => jest.fn() }));
jest.mock("react-toastify", () => ({ toast: { error: jest.fn() } }));

beforeEach(() => {
  localStorage.setItem("idToken", `h.${btoa(JSON.stringify({ "custom:user_id": "u1" }))}.s`);
  getMyOrganizations.mockResolvedValue({ data: [] });
});
afterEach(() => localStorage.clear());

const loadedPrices = async (tickets) => {
  getEvent.mockResolvedValue({ data: { _id: "e1", userId: "u1", name: "Drive", startDate: "2040-05-31T16:00:00Z", tickets: tickets.map((t) => ({ option: "Tabs Tickets", ...t })) } });
  render(<EventEditNew />);
  return JSON.parse((await screen.findByTestId("prices")).textContent);
};

describe("editing an event with saved tickets", () => {
  it("keeps a stored price of 0, whatever the ticket is called", async () => {
    expect(await loadedPrices([{ type: "Free", price: 0 }, { type: "General Admission", price: 0 }])).toEqual(["0", "0"]);
  });
  it("gives a Free ticket with no saved price a price of 0", async () => {
    expect(await loadedPrices([{ type: "Free" }, { type: "Free", price: "" }, { type: "Free", price: null }])).toEqual(["0", "0", "0"]);
  });
  it("leaves other prices alone, and a paid ticket with no price stays blank", async () => {
    expect(await loadedPrices([{ type: "VIP", price: 100 }, { type: "VIP" }])).toEqual(["100", ""]);
  });
});
