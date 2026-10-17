import axios from "axios";
import configJSON from "../config.json";
import { getWeatherPreview } from "./weatherPreviewService";

// The service uses a standalone axios instance (no 401 interceptor), so mock axios
// directly. Without this mock the tests would make real network requests.
jest.mock("axios", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const PREVIEW_URL = `${configJSON.backendUrl}weather/preview`;

describe("getWeatherPreview", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it("should call axios.get with the weather preview URL", async () => {
    axios.get.mockResolvedValue({ data: {} });

    await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z");

    expect(axios.get).toHaveBeenCalledWith(PREVIEW_URL, expect.any(Object));
  });

  it("should pass latitude, longitude, and eventDate as params", async () => {
    axios.get.mockResolvedValue({ data: {} });

    await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z");

    expect(axios.get).toHaveBeenCalledWith(
      PREVIEW_URL,
      expect.objectContaining({
        params: {
          latitude: 33.749,
          longitude: -84.388,
          eventDate: "2025-07-12T18:00:00Z",
        },
      })
    );
  });

  it("should send the stored id token as a Bearer token", async () => {
    axios.get.mockResolvedValue({ data: {} });
    localStorage.setItem("idToken", "test-id-token");

    await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z");

    expect(axios.get.mock.calls[0][1].headers).toEqual({ Authorization: "Bearer test-id-token" });
  });

  it("should send no Authorization header when signed out", async () => {
    axios.get.mockResolvedValue({ data: {} });

    await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z");

    expect(axios.get.mock.calls[0][1].headers).toEqual({});
  });

  it("should pass the abort signal in the request config", async () => {
    axios.get.mockResolvedValue({ data: {} });
    const controller = new AbortController();

    await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z", controller.signal);

    expect(axios.get).toHaveBeenCalledWith(
      PREVIEW_URL,
      expect.objectContaining({ signal: controller.signal })
    );
  });

  it("should set timeout to 15000ms", async () => {
    axios.get.mockResolvedValue({ data: {} });

    await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z");

    expect(axios.get).toHaveBeenCalledWith(
      PREVIEW_URL,
      expect.objectContaining({ timeout: 15000 })
    );
  });

  it("should pass signal as undefined when no signal is provided", async () => {
    axios.get.mockResolvedValue({ data: {} });

    await getWeatherPreview(40.7128, -74.006, "2025-07-15T10:00:00Z");

    expect(axios.get.mock.calls[0][1].signal).toBeUndefined();
  });

  it("should return the response from axios.get", async () => {
    const mockResponse = {
      data: {
        weatherStatus: "Normal",
        currentConditions: { temperature: 72 },
        safetyDisclaimer: "Weather info disclaimer...",
      },
    };
    axios.get.mockResolvedValue(mockResponse);

    const result = await getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z");

    expect(result).toEqual(mockResponse);
  });

  it("should propagate errors from axios.get", async () => {
    axios.get.mockRejectedValue(new Error("Network Error"));

    await expect(
      getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z")
    ).rejects.toThrow("Network Error");
  });

  it("should propagate HTTP error responses", async () => {
    const httpError = {
      response: {
        status: 503,
        data: { error: "Weather data is temporarily unavailable" },
      },
    };
    axios.get.mockRejectedValue(httpError);

    await expect(
      getWeatherPreview(33.749, -84.388, "2025-07-12T18:00:00Z")
    ).rejects.toEqual(httpError);
  });
});
