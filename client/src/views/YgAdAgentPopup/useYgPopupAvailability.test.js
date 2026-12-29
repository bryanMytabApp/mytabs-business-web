// The card is told about the business picked in the header, not another one.
import { renderHook, waitFor } from "@testing-library/react";
import useYgPopupAvailability from "./useYgPopupAvailability";
import { getPopupAvailability } from "../../services/yahnestAds";
import { getBusiness } from "../../services/businessService";

jest.mock("../../services/yahnestAds", () => ({ getPopupAvailability: jest.fn() }));
jest.mock("../../services/businessService", () => ({ getBusiness: jest.fn() }));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "");
beforeEach(() => { sessionStorage.setItem("selectedBusinessId", "BIZ-9"); localStorage.setItem("idToken", `x.${b64({ "custom:user_id": "u1", email: "owner@example.test" })}.y`); getPopupAvailability.mockResolvedValue(true); });
afterEach(() => { sessionStorage.clear(); localStorage.clear(); jest.clearAllMocks(); });

it("gives that business's name and the signed-in email", async () => {
  getBusiness.mockResolvedValue({ data: { _id: "BIZ-9", name: "Find Texas" } });
  const { result } = renderHook(() => useYgPopupAvailability());
  await waitFor(() => expect(result.current.available).toBe(true));
  expect(getBusiness).toHaveBeenCalledWith("u1", "BIZ-9");
  expect(result.current.who).toEqual({ name: "Find Texas", email: "owner@example.test" });
});
it("still turns the card on when the name cannot be read, and never asks when the card is off", async () => {
  getBusiness.mockRejectedValue(new Error("no"));
  const { result } = renderHook(() => useYgPopupAvailability());
  await waitFor(() => expect(result.current.available).toBe(true));
  expect(result.current.who.name).toBe("");
  getBusiness.mockClear(); getPopupAvailability.mockResolvedValue(false);
  renderHook(() => useYgPopupAvailability());
  await waitFor(() => expect(getPopupAvailability).toHaveBeenCalledTimes(2));
  expect(getBusiness).not.toHaveBeenCalled();
});
