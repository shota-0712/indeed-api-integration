import { describe, it, expect, vi, afterEach } from "vitest";
import { toCompact, toISO, getJstYesterday } from "../src/domain/reportDate.js";

describe("toCompact", () => {
  it("converts YYYY-MM-DD to YYYYMMDD", () => {
    expect(toCompact("2026-05-04")).toBe("20260504");
  });

  it("handles year boundary", () => {
    expect(toCompact("2026-01-01")).toBe("20260101");
  });

  it("handles end of year", () => {
    expect(toCompact("2025-12-31")).toBe("20251231");
  });
});

describe("toISO", () => {
  it("converts YYYYMMDD to YYYY-MM-DD", () => {
    expect(toISO("20260504")).toBe("2026-05-04");
  });

  it("handles year boundary", () => {
    expect(toISO("20260101")).toBe("2026-01-01");
  });

  it("handles end of year", () => {
    expect(toISO("20251231")).toBe("2025-12-31");
  });
});

describe("toCompact and toISO are inverses", () => {
  it("round-trips ISO → compact → ISO", () => {
    const original = "2026-05-04";
    expect(toISO(toCompact(original))).toBe(original);
  });

  it("round-trips compact → ISO → compact", () => {
    const original = "20260504";
    expect(toCompact(toISO(original))).toBe(original);
  });
});

describe("getJstYesterday", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns yesterday in JST when now is 2026-05-05T00:00:00+09:00", () => {
    // 2026-05-05 00:00:00 JST = 2026-05-04 15:00:00 UTC
    vi.setSystemTime(new Date("2026-05-04T15:00:00.000Z"));
    expect(getJstYesterday("Asia/Tokyo")).toBe("2026-05-04");
  });

  it("returns yesterday in JST when now is 2026-05-05T12:00:00+09:00", () => {
    // 2026-05-05 12:00:00 JST = 2026-05-05 03:00:00 UTC
    vi.setSystemTime(new Date("2026-05-05T03:00:00.000Z"));
    expect(getJstYesterday("Asia/Tokyo")).toBe("2026-05-04");
  });

  it("returns correct date at JST midnight boundary (23:59:59 JST prev day)", () => {
    // 2026-05-04 23:59:59 JST = 2026-05-04 14:59:59 UTC
    vi.setSystemTime(new Date("2026-05-04T14:59:59.000Z"));
    expect(getJstYesterday("Asia/Tokyo")).toBe("2026-05-03");
  });

  it("returns correct date at year boundary", () => {
    // 2026-01-01 09:00:00 JST = 2026-01-01 00:00:00 UTC
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    expect(getJstYesterday("Asia/Tokyo")).toBe("2025-12-31");
  });

  it("uses UTC timezone when specified", () => {
    // 2026-05-05 01:00:00 UTC
    vi.setSystemTime(new Date("2026-05-05T01:00:00.000Z"));
    expect(getJstYesterday("UTC")).toBe("2026-05-04");
  });
});
