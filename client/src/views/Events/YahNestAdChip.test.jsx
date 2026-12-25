// Validates Requirements 8.1, 8.2 (yahnest-ad-integration)
import React from "react";
import { render, screen } from "@testing-library/react";
import YahNestAdChip from "./YahNestAdChip";

describe("YahNestAdChip", () => {
  it.each([
    ["brief_received", "Waiting for YG Ad Agent"], ["plan_ready", "Plan ready"], ["ad_written", "Ad written"],
    ["order_sent", "Order sent"], ["reply_received", "Reply received"], ["completed", "Completed"], ["cancelled", "Cancelled"],
  ])("shows %s in plain words", (state, text) => {
    render(<YahNestAdChip state={state} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
  it("says it is waiting for an unknown or missing state, never the raw value", () => {
    render(<YahNestAdChip state="weird_state" />);
    expect(screen.getByText("Waiting for YG Ad Agent")).toBeInTheDocument(); expect(screen.queryByText("weird_state")).not.toBeInTheDocument();
  });
  it("has a status role and a text label (not colour alone)", () => {
    render(<YahNestAdChip state="order_sent" />);
    expect(screen.getByRole("status")).toHaveTextContent("Order sent");
  });
});
