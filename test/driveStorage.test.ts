import { describe, expect, it, vi } from "vitest";
import type { Manifest } from "../src/domain/manifest.js";
import { DriveStorage } from "../src/storage/driveStorage.js";
import type { DriveClient, DriveFileRecord } from "../src/storage/googleDriveStorage.js";

const ROOT_FOLDER_ID = "root-folder-id";
const CSV_FOLDER_NAME = "csv";
const JSON_FOLDER_NAME = "json";
const REPORT_VERSION = 8;

const CONFIG = {
  rootFolderId: ROOT_FOLDER_ID,
  csvFolderName: CSV_FOLDER_NAME,
  jsonFolderName: JSON_FOLDER_NAME,
  reportVersion: REPORT_VERSION,
};

const CSV_FOLDER_RECORD: DriveFileRecord = {
  fileId: "csv-folder-id",
  createdTime: "2026-01-01T00:00:00Z",
};
const JSON_FOLDER_RECORD: DriveFileRecord = {
  fileId: "json-folder-id",
  createdTime: "2026-01-01T00:00:00Z",
};
const CSV_FILE_RECORD: DriveFileRecord = {
  fileId: "csv-file-id",
  createdTime: "2026-05-05T00:00:00Z",
};
const JSON_FILE_RECORD: DriveFileRecord = {
  fileId: "json-file-id",
  createdTime: "2026-05-05T00:00:00Z",
};

const REPORT_DATE = "2026-05-05";
const CSV_FILE_NAME = "indeed_sponsored_jobs_20260505_v8.csv";
const JSON_FILE_NAME = "manifest_20260505_v8.json";

const SAMPLE_MANIFEST: Manifest = {
  source: "indeed_sponsored_jobs",
  report_date: REPORT_DATE,
  report_date_compact: "20260505",
  report_version: "8",
  report_id: "report-123",
  csv_file_name: CSV_FILE_NAME,
  csv_drive_path: `IndeedAPI/csv/${CSV_FILE_NAME}`,
  row_count: 42,
  fetched_at: "2026-05-05T12:00:00Z",
  status: "success",
  error_message: null,
};

function noopClient(): DriveClient {
  return {
    listByName: vi.fn().mockResolvedValue([]),
    createFolder: vi.fn().mockResolvedValue(CSV_FOLDER_RECORD),
    createFile: vi.fn().mockResolvedValue(CSV_FILE_RECORD),
    updateFile: vi.fn().mockResolvedValue(CSV_FILE_RECORD),
  };
}

describe("DriveStorage.saveCsv", () => {
  it("creates folder and file on first run (nothing exists)", async () => {
    const listByName = vi.fn().mockResolvedValue([]);
    const createFolder = vi.fn().mockResolvedValue(CSV_FOLDER_RECORD);
    const createFile = vi.fn().mockResolvedValue(CSV_FILE_RECORD);
    const updateFile = vi.fn();
    const client: DriveClient = { listByName, createFolder, createFile, updateFile };
    const storage = new DriveStorage(client, CONFIG);

    const result = await storage.saveCsv({
      reportDate: REPORT_DATE,
      content: Buffer.from("a,b\n1,2"),
    });

    expect(createFolder).toHaveBeenCalledWith({ name: CSV_FOLDER_NAME, parentId: ROOT_FOLDER_ID });
    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({
        name: CSV_FILE_NAME,
        parentId: CSV_FOLDER_RECORD.fileId,
        mimeType: "text/csv",
      }),
    );
    expect(updateFile).not.toHaveBeenCalled();
    expect(result).toEqual({
      fileId: CSV_FILE_RECORD.fileId,
      fileName: CSV_FILE_NAME,
      drivePath: `IndeedAPI/${CSV_FOLDER_NAME}/${CSV_FILE_NAME}`,
    });
  });

  it("reuses existing folder and updates file on second run (upsert)", async () => {
    const listByName = vi
      .fn()
      .mockResolvedValueOnce([CSV_FOLDER_RECORD])
      .mockResolvedValueOnce([CSV_FILE_RECORD]);
    const createFolder = vi.fn();
    const createFile = vi.fn();
    const updateFile = vi.fn().mockResolvedValue(CSV_FILE_RECORD);
    const client: DriveClient = { listByName, createFolder, createFile, updateFile };
    const storage = new DriveStorage(client, CONFIG);

    const result = await storage.saveCsv({
      reportDate: REPORT_DATE,
      content: Buffer.from("a,b\n3,4"),
    });

    expect(createFolder).not.toHaveBeenCalled();
    expect(createFile).not.toHaveBeenCalled();
    expect(updateFile).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: CSV_FILE_RECORD.fileId }),
    );
    expect(result.fileId).toBe(CSV_FILE_RECORD.fileId);
  });

  it("logs warning and picks newest when multiple files exist", async () => {
    const older: DriveFileRecord = { fileId: "old-file-id", createdTime: "2026-04-01T00:00:00Z" };
    const newer: DriveFileRecord = { fileId: "new-file-id", createdTime: "2026-05-05T00:00:00Z" };
    const listByName = vi
      .fn()
      .mockResolvedValueOnce([CSV_FOLDER_RECORD])
      .mockResolvedValueOnce([older, newer]);
    const updateFile = vi.fn().mockResolvedValue(newer);
    const client: DriveClient = { ...noopClient(), listByName, updateFile };
    const warnSpy = vi.spyOn(process.stdout, "write");
    const storage = new DriveStorage(client, CONFIG);

    await storage.saveCsv({ reportDate: REPORT_DATE, content: Buffer.from("data") });

    expect(updateFile).toHaveBeenCalledWith(expect.objectContaining({ fileId: newer.fileId }));
    const warnCalls = warnSpy.mock.calls
      .map((c) => String(c[0]))
      .filter((s) => s.includes("WARN") && s.includes("Multiple files"));
    expect(warnCalls.length).toBeGreaterThan(0);
    warnSpy.mockRestore();
  });

  it("propagates Drive API errors", async () => {
    const listByName = vi.fn().mockRejectedValue(new Error("Drive API 500"));
    const client: DriveClient = { ...noopClient(), listByName };
    const storage = new DriveStorage(client, CONFIG);

    await expect(
      storage.saveCsv({ reportDate: REPORT_DATE, content: Buffer.from("data") }),
    ).rejects.toThrow("Drive API 500");
  });
});

describe("DriveStorage.saveManifest", () => {
  it("creates json folder and file on first run", async () => {
    const listByName = vi.fn().mockResolvedValue([]);
    const createFolder = vi.fn().mockResolvedValue(JSON_FOLDER_RECORD);
    const createFile = vi.fn().mockResolvedValue(JSON_FILE_RECORD);
    const updateFile = vi.fn();
    const client: DriveClient = { listByName, createFolder, createFile, updateFile };
    const storage = new DriveStorage(client, CONFIG);

    const result = await storage.saveManifest({
      reportDate: REPORT_DATE,
      manifest: SAMPLE_MANIFEST,
    });

    expect(createFolder).toHaveBeenCalledWith({ name: JSON_FOLDER_NAME, parentId: ROOT_FOLDER_ID });
    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({
        name: JSON_FILE_NAME,
        parentId: JSON_FOLDER_RECORD.fileId,
        mimeType: "application/json",
      }),
    );
    expect(updateFile).not.toHaveBeenCalled();
    expect(result).toEqual({
      fileId: JSON_FILE_RECORD.fileId,
      fileName: JSON_FILE_NAME,
      drivePath: `IndeedAPI/${JSON_FOLDER_NAME}/${JSON_FILE_NAME}`,
    });
  });

  it("updates manifest file on second run (upsert)", async () => {
    const listByName = vi
      .fn()
      .mockResolvedValueOnce([JSON_FOLDER_RECORD])
      .mockResolvedValueOnce([JSON_FILE_RECORD]);
    const createFolder = vi.fn();
    const createFile = vi.fn();
    const updateFile = vi.fn().mockResolvedValue(JSON_FILE_RECORD);
    const client: DriveClient = { listByName, createFolder, createFile, updateFile };
    const storage = new DriveStorage(client, CONFIG);

    await storage.saveManifest({ reportDate: REPORT_DATE, manifest: SAMPLE_MANIFEST });

    expect(createFolder).not.toHaveBeenCalled();
    expect(createFile).not.toHaveBeenCalled();
    expect(updateFile).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: JSON_FILE_RECORD.fileId }),
    );
  });

  it("logs warning when multiple folders exist and uses newest", async () => {
    const olderFolder: DriveFileRecord = {
      fileId: "old-folder-id",
      createdTime: "2026-01-01T00:00:00Z",
    };
    const newerFolder: DriveFileRecord = {
      fileId: "new-folder-id",
      createdTime: "2026-05-01T00:00:00Z",
    };
    const listByName = vi
      .fn()
      .mockResolvedValueOnce([olderFolder, newerFolder])
      .mockResolvedValueOnce([]);
    const createFile = vi.fn().mockResolvedValue(JSON_FILE_RECORD);
    const client: DriveClient = { ...noopClient(), listByName, createFile };
    const warnSpy = vi.spyOn(process.stdout, "write");
    const storage = new DriveStorage(client, CONFIG);

    await storage.saveManifest({ reportDate: REPORT_DATE, manifest: SAMPLE_MANIFEST });

    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({ parentId: newerFolder.fileId }),
    );
    const warnCalls = warnSpy.mock.calls
      .map((c) => String(c[0]))
      .filter((s) => s.includes("WARN") && s.includes("Multiple folders"));
    expect(warnCalls.length).toBeGreaterThan(0);
    warnSpy.mockRestore();
  });

  it("serializes manifest as JSON in the uploaded content", async () => {
    let capturedContent: import("node:stream").Readable | undefined;
    const listByName = vi.fn().mockResolvedValue([]);
    const createFolder = vi.fn().mockResolvedValue(JSON_FOLDER_RECORD);
    const createFile = vi
      .fn()
      .mockImplementation((params: { content: import("node:stream").Readable }) => {
        capturedContent = params.content;
        return Promise.resolve(JSON_FILE_RECORD);
      });
    const client: DriveClient = { listByName, createFolder, createFile, updateFile: vi.fn() };
    const storage = new DriveStorage(client, CONFIG);

    await storage.saveManifest({ reportDate: REPORT_DATE, manifest: SAMPLE_MANIFEST });

    expect(capturedContent).toBeDefined();
    const chunks: Buffer[] = [];
    for await (const chunk of capturedContent!) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
    }
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
    expect(parsed).toEqual(SAMPLE_MANIFEST);
  });
});
