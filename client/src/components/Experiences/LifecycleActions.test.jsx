import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import LifecycleActions from "./LifecycleActions";

// Action buttons are icon-only; each one's accessible name comes from its title.
const button = (name) => screen.getByRole("button", { name });

describe("LifecycleActions", () => {
  it("renders without crashing for Live state", () => {
    render(<LifecycleActions state="Live" />);
    expect(button("Pause")).toBeInTheDocument();
    expect(button("Close")).toBeInTheDocument();
  });

  it("renders Configure and Go Live for Draft state", () => {
    render(<LifecycleActions state="Draft" />);
    expect(button("Configure")).toBeInTheDocument();
    expect(button("Go Live")).toBeInTheDocument();
  });

  it("renders Configure and Activate for Scheduled state", () => {
    render(<LifecycleActions state="Scheduled" />);
    expect(button("Configure")).toBeInTheDocument();
    expect(button("Activate")).toBeInTheDocument();
  });

  it("renders Resume for Paused state", () => {
    render(<LifecycleActions state="Paused" />);
    expect(button("Resume")).toBeInTheDocument();
  });

  it("renders Reset to Draft for Closed state while the draw is still open", () => {
    render(<LifecycleActions state="Closed" drawState="OPEN" />);
    expect(button("Reset to Draft")).toBeInTheDocument();
  });

  it("renders nothing for Closed state once a draw has been executed", () => {
    const { container } = render(<LifecycleActions state="Closed" drawState="DRAW_COMPLETE" />);
    expect(container.innerHTML).toBe("");
  });

  it("renders nothing for Analytics state", () => {
    const { container } = render(<LifecycleActions state="Analytics" />);
    expect(container.innerHTML).toBe("");
  });

  it("renders a Preview button when onPreview is provided", () => {
    const onPreview = jest.fn();
    render(<LifecycleActions state="Analytics" onPreview={onPreview} />);
    fireEvent.click(button("Preview"));
    expect(onPreview).toHaveBeenCalledTimes(1);
  });

  it("calls onAction with the correct action string", () => {
    const onAction = jest.fn();
    render(<LifecycleActions state="Live" onAction={onAction} />);
    fireEvent.click(button("Pause"));
    expect(onAction).toHaveBeenCalledWith("pause");
  });

  it("disables buttons when disabled prop is true", () => {
    render(<LifecycleActions state="Live" disabled />);
    expect(button("Pause")).toBeDisabled();
    expect(button("Close")).toBeDisabled();
  });
});
