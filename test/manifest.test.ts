import { describe, it, expect } from "vitest";
import { buildManifest } from "../src/domain/manifest.js";

const BASE_PARAMS = {
  reportDate: "2026-05-04",
  reportVersion: 8,
  reportId: "report-abc-123",
  rowCount: 42,
  fetchedAt: "2026-05-05T05:00:00+09:00",
  status: "success" as const,
};

describe("buildManifest", () => {
  it("builds a success manifest with all fields", () => {
    const manifest = buildManifest(BASE_PARAMS);

    expect(manifest.source).toBe("indeed_sponsored_jobs");
    expect(manifest.report_date).toBe("2026-05-04");
    expect(manifest.report_date_compact).toBe("20260504");
    expect(manifest.report_version).toBe("8");
    expect(manifest.report_id).toBe("report-abc-123");
    expect(manifest.csv_file_name).toBe("indeed_sponsored_jobs_20260504_v8.csv");
    expect(manifest.csv_drive_path).toBe("IndeedAPI/csv/indeed_sponsored_jobs_20260504_v8.csv");
    expect(manifest.row_count).toBe(42);
    expect(manifest.fetched_at).toBe("2026-05-05T05:00:00+09:00");
    expect(manifest.status).toBe("success");
    expect(manifest.error_message).toBeNull();
  });

  it("builds a failed manifest with error message", () => {
    const manifest = buildManifest({
      ...BASE_PARAMS,
      status: "failed",
      errorMessage: "Indeed API returned 500",
      rowCount: 0,
    });

    expect(manifest.status).toBe("failed");
    expect(manifest.error_message).toBe("Indeed API returned 500");
    expect(manifest.row_count).toBe(0);
  });

  it("error_message is null when not provided on success", () => {
    const manifest = buildManifest(BASE_PARAMS);
    expect(manifest.error_message).toBeNull();
  });

  it("error_message is null when explicitly set to null", () => {
    const manifest = buildManifest({ ...BASE_PARAMS, errorMessage: null });
    expect(manifest.error_message).toBeNull();
  });

  it("uses custom folder names in csv_drive_path", () => {
    const manifest = buildManifest({
      ...BASE_PARAMS,
      csvFolderName: "data",
      rootFolderName: "MyRoot",
    });
    expect(manifest.csv_drive_path).toBe("MyRoot/data/indeed_sponsored_jobs_20260504_v8.csv");
  });

  it("report_version is stored as string", () => {
    const manifest = buildManifest({ ...BASE_PARAMS, reportVersion: 9 });
    expect(manifest.report_version).toBe("9");
    expect(typeof manifest.report_version).toBe("string");
  });

  it("csv_file_name matches jsonifiable naming convention", () => {
    const manifest = buildManifest(BASE_PARAMS);
    expect(manifest.csv_file_name).toMatch(/^indeed_sponsored_jobs_\d{8}_v\d+\.csv$/);
  });
});
