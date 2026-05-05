import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { logger } from "../src/utils/logger.js";

describe("logger - secret masking", () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function getLastStdout(): string {
    const calls = stdoutSpy.mock.calls;
    const last = calls[calls.length - 1];
    if (!last || !last[0]) return "";
    const arg = last[0];
    return typeof arg === "string" ? arg : Buffer.from(arg).toString("utf8");
  }

  function getLastStderr(): string {
    const calls = stderrSpy.mock.calls;
    const last = calls[calls.length - 1];
    if (!last || !last[0]) return "";
    const arg = last[0];
    return typeof arg === "string" ? arg : Buffer.from(arg).toString("utf8");
  }

  it("masks 'secret' key values", () => {
    logger.info("test", { secret: "my-super-secret" });
    const output = getLastStdout();
    expect(output).not.toContain("my-super-secret");
    expect(output).toContain("[MASKED]");
  });

  it("masks 'token' key values", () => {
    logger.info("test", { token: "bearer-abc123" });
    const output = getLastStdout();
    expect(output).not.toContain("bearer-abc123");
    expect(output).toContain("[MASKED]");
  });

  it("masks 'authorization' key values", () => {
    logger.info("test", { authorization: "Bearer xyz" });
    const output = getLastStdout();
    expect(output).not.toContain("Bearer xyz");
    expect(output).toContain("[MASKED]");
  });

  it("masks 'client_secret' key values", () => {
    logger.info("test", { client_secret: "mysecret" });
    const output = getLastStdout();
    expect(output).not.toContain("mysecret");
    expect(output).toContain("[MASKED]");
  });

  it("masks keys case-insensitively (TOKEN, SECRET)", () => {
    logger.info("test", { TOKEN: "val1", SECRET: "val2" });
    const output = getLastStdout();
    expect(output).not.toContain("val1");
    expect(output).not.toContain("val2");
  });

  it("does not mask non-sensitive keys", () => {
    logger.info("test", { userId: "user-123", action: "login" });
    const output = getLastStdout();
    expect(output).toContain("user-123");
    expect(output).toContain("login");
  });

  it("masks sensitive keys nested in objects", () => {
    logger.info("test", { headers: { authorization: "Bearer token123" } });
    const output = getLastStdout();
    expect(output).not.toContain("Bearer token123");
    expect(output).toContain("[MASKED]");
  });

  it("masks sensitive keys in arrays of objects", () => {
    logger.info("test", { items: [{ secret: "hidden" }] });
    const output = getLastStdout();
    expect(output).not.toContain("hidden");
    expect(output).toContain("[MASKED]");
  });

  it("outputs structured JSON with severity INFO", () => {
    logger.info("hello world");
    const output = getLastStdout();
    const parsed = JSON.parse(output) as Record<string, unknown>;
    expect(parsed["severity"]).toBe("INFO");
    expect(parsed["message"]).toBe("hello world");
    expect(typeof parsed["timestamp"]).toBe("string");
  });

  it("outputs structured JSON with severity WARN", () => {
    logger.warn("warning message");
    const output = getLastStdout();
    const parsed = JSON.parse(output) as Record<string, unknown>;
    expect(parsed["severity"]).toBe("WARN");
  });

  it("writes ERROR to stderr", () => {
    logger.error("something failed");
    const output = getLastStderr();
    const parsed = JSON.parse(output) as Record<string, unknown>;
    expect(parsed["severity"]).toBe("ERROR");
  });

  it("outputs valid JSON even without context", () => {
    logger.info("no context");
    const output = getLastStdout();
    expect(() => JSON.parse(output) as unknown).not.toThrow();
  });
});
