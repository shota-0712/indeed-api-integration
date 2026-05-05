import { describe, it, expect, vi, beforeEach } from "vitest";
import { retry, HttpError, isRetryableHttpError } from "../src/utils/retry.js";

vi.mock("../src/utils/sleep.js", () => ({
  sleep: vi.fn().mockResolvedValue(undefined),
}));

const DEFAULT_OPTIONS = {
  maxAttempts: 3,
  initialDelayMs: 100,
  maxDelayMs: 1000,
  shouldRetry: isRetryableHttpError,
};

describe("retry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns result on first success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await retry(fn, DEFAULT_OPTIONS);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on retryable error and succeeds", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new HttpError(500, "Server Error"))
      .mockResolvedValue("ok");
    const result = await retry(fn, DEFAULT_OPTIONS);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("retries on 429 Too Many Requests", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new HttpError(429, "Rate Limited"))
      .mockResolvedValue("ok");
    const result = await retry(fn, DEFAULT_OPTIONS);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("throws immediately on 4xx (non-429) without retry", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(400, "Bad Request"));
    await expect(retry(fn, DEFAULT_OPTIONS)).rejects.toThrow(HttpError);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("throws immediately on 404 without retry", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(404, "Not Found"));
    await expect(retry(fn, DEFAULT_OPTIONS)).rejects.toThrow(HttpError);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("exhausts all attempts and throws on persistent retryable error", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(503, "Service Unavailable"));
    await expect(retry(fn, { ...DEFAULT_OPTIONS, maxAttempts: 3 })).rejects.toThrow(HttpError);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("throws non-HttpError without retry when shouldRetry returns false", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("unexpected"));
    await expect(retry(fn, DEFAULT_OPTIONS)).rejects.toThrow("unexpected");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("respects maxAttempts limit", async () => {
    const fn = vi.fn().mockRejectedValue(new HttpError(500, "Error"));
    await expect(retry(fn, { ...DEFAULT_OPTIONS, maxAttempts: 5 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(5);
  });

  it("uses custom shouldRetry function", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error("retry me")).mockResolvedValue("done");
    const result = await retry(fn, {
      ...DEFAULT_OPTIONS,
      shouldRetry: (e) => e instanceof Error && e.message === "retry me",
    });
    expect(result).toBe("done");
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe("isRetryableHttpError", () => {
  it("returns true for 429", () => {
    expect(isRetryableHttpError(new HttpError(429, "Rate Limited"))).toBe(true);
  });

  it("returns true for 500", () => {
    expect(isRetryableHttpError(new HttpError(500, "Internal Server Error"))).toBe(true);
  });

  it("returns true for 503", () => {
    expect(isRetryableHttpError(new HttpError(503, "Service Unavailable"))).toBe(true);
  });

  it("returns false for 400", () => {
    expect(isRetryableHttpError(new HttpError(400, "Bad Request"))).toBe(false);
  });

  it("returns false for 401", () => {
    expect(isRetryableHttpError(new HttpError(401, "Unauthorized"))).toBe(false);
  });

  it("returns false for 404", () => {
    expect(isRetryableHttpError(new HttpError(404, "Not Found"))).toBe(false);
  });

  it("returns false for generic Error", () => {
    expect(isRetryableHttpError(new Error("network error"))).toBe(false);
  });

  it("returns false for non-Error values", () => {
    expect(isRetryableHttpError("string error")).toBe(false);
    expect(isRetryableHttpError(null)).toBe(false);
  });
});

describe("HttpError", () => {
  it("stores status code", () => {
    const err = new HttpError(500, "Server Error");
    expect(err.status).toBe(500);
    expect(err.message).toBe("Server Error");
    expect(err.name).toBe("HttpError");
  });

  it("is an instance of Error", () => {
    expect(new HttpError(500, "err")).toBeInstanceOf(Error);
  });
});
