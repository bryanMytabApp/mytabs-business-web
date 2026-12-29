// Validates Requirements 27.4 and 27.10 (yahnest-ad-integration Part 3): the popup's two calls.
import http from "../utils/axios/http";
import { getPopupAvailability, getJoinUrl } from "./yahnestAds";

jest.mock("../utils/axios/http", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

it("is available only when the server says exactly true", async () => {
  http.get.mockResolvedValueOnce({ data: { available: true } }).mockResolvedValueOnce({ data: { available: "yes" } });
  expect(await getPopupAvailability("BIZ-1")).toBe(true); expect(await getPopupAvailability("BIZ-1")).toBe(false);
  expect(http.get).toHaveBeenCalledWith("yahnest/popup", { params: { businessId: "BIZ-1" } });
});
it("stays off when the call fails (the route is not deployed yet)", async () => {
  http.get.mockRejectedValueOnce(new Error("403")); expect(await getPopupAvailability("BIZ-1")).toBe(false);
});
it("asks for a link for the business and returns the address", async () => {
  http.post.mockResolvedValueOnce({ data: { url: "https://yg-ads.cloud/plugin#t=a.b" } });
  expect(await getJoinUrl("BIZ-1")).toBe("https://yg-ads.cloud/plugin#t=a.b");
  expect(http.post).toHaveBeenCalledWith("yahnest/join-link", { businessId: "BIZ-1" });
});
