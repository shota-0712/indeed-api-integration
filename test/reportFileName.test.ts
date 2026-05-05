import { describe, it, expect } from "vitest";
import { csvFileName, jsonFileName, csvDrivePath } from "../src/domain/reportFileName.js";

describe("csvFileName", () => {
  it("generates correct CSV file name", () => {
    expect(csvFileName("2026-05-04", 8)).toBe("indeed_sponsored_jobs_20260504_v8.csv");
  });

  it("uses report version in file name", () => {
    expect(csvFileName("2026-05-04", 9)).toBe("indeed_sponsored_jobs_20260504_v9.csv");
  });

  it("handles year boundary", () => {
    expect(csvFileName("2026-01-01", 8)).toBe("indeed_sponsored_jobs_20260101_v8.csv");
  });
});

describe("jsonFileName", () => {
  it("generates correct JSON manifest file name", () => {
    expect(jsonFileName("2026-05-04", 8)).toBe("manifest_20260504_v8.json");
  });

  it("uses report version in file name", () => {
    expect(jsonFileName("2026-05-04", 9)).toBe("manifest_20260504_v9.json");
  });

  it("handles end of year", () => {
    expect(jsonFileName("2025-12-31", 8)).toBe("manifest_20251231_v8.json");
  });
});

describe("csvDrivePath", () => {
  it("generates default drive path", () => {
    expect(csvDrivePath("2026-05-04", 8)).toBe(
      "IndeedAPI/csv/indeed_sponsored_jobs_20260504_v8.csv",
    );
  });

  it("uses custom folder names", () => {
    expect(csvDrivePath("2026-05-04", 8, "data", "MyFolder")).toBe(
      "MyFolder/data/indeed_sponsored_jobs_20260504_v8.csv",
    );
  });

  it("uses custom csv folder name with default root", () => {
    expect(csvDrivePath("2026-05-04", 8, "csv-files")).toBe(
      "IndeedAPI/csv-files/indeed_sponsored_jobs_20260504_v8.csv",
    );
  });
});
