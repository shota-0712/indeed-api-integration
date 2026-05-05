import { Readable } from "node:stream";
import type { Manifest } from "../domain/manifest.js";
import { csvFileName, jsonFileName } from "../domain/reportFileName.js";

import { logger } from "../utils/logger.js";
import type { DriveClient } from "./googleDriveStorage.js";
import type { SaveResult, Storage } from "./storageTypes.js";

const ROOT_FOLDER_DISPLAY_NAME = "IndeedAPI";

interface DriveStorageConfig {
  rootFolderId: string;
  csvFolderName: string;
  jsonFolderName: string;
  reportVersion: number;
}

export class DriveStorage implements Storage {
  constructor(
    private readonly client: DriveClient,
    private readonly config: DriveStorageConfig,
  ) {}

  async saveCsv(input: { reportDate: string; content: Buffer }): Promise<SaveResult> {
    const { reportDate, content } = input;
    const { rootFolderId, csvFolderName, reportVersion } = this.config;

    const csvFolderId = await this.ensureFolder(csvFolderName, rootFolderId);
    const fileName = csvFileName(reportDate, reportVersion);
    const drivePath = `${ROOT_FOLDER_DISPLAY_NAME}/${csvFolderName}/${fileName}`;

    const { fileId } = await this.upsertFile({
      name: fileName,
      parentId: csvFolderId,
      mimeType: "text/csv",
      content: Readable.from(content),
    });

    logger.info("CSV saved to Drive", { fileName, drivePath, fileId });
    return { fileId, fileName, drivePath };
  }

  async saveManifest(input: { reportDate: string; manifest: Manifest }): Promise<SaveResult> {
    const { reportDate, manifest } = input;
    const { rootFolderId, jsonFolderName, reportVersion } = this.config;

    const jsonFolderId = await this.ensureFolder(jsonFolderName, rootFolderId);
    const fileName = jsonFileName(reportDate, reportVersion);
    const drivePath = `${ROOT_FOLDER_DISPLAY_NAME}/${jsonFolderName}/${fileName}`;
    const jsonBuffer = Buffer.from(JSON.stringify(manifest, null, 2), "utf-8");

    const { fileId } = await this.upsertFile({
      name: fileName,
      parentId: jsonFolderId,
      mimeType: "application/json",
      content: Readable.from(jsonBuffer),
    });

    logger.info("Manifest saved to Drive", { fileName, drivePath, fileId });
    return { fileId, fileName, drivePath };
  }

  private async ensureFolder(name: string, parentId: string): Promise<string> {
    const found = await this.client.listByName({ name, parentId });
    if (found.length === 0) {
      logger.info("Creating folder on Drive", { name, parentId });
      const { fileId } = await this.client.createFolder({ name, parentId });
      return fileId;
    }
    if (found.length > 1) {
      logger.warn("Multiple folders found with same name; using newest", {
        name,
        parentId,
        count: found.length,
      });
    }
    const sorted = found.sort((a, b) => b.createdTime.localeCompare(a.createdTime));
    const newest = sorted[0];
    if (newest === undefined) throw new Error("listByName returned empty after length check");
    return newest.fileId;
  }

  private async upsertFile(params: {
    name: string;
    parentId: string;
    mimeType: string;
    content: Readable;
  }): Promise<{ fileId: string }> {
    const found = await this.client.listByName({ name: params.name, parentId: params.parentId });
    if (found.length === 0) {
      return this.client.createFile(params);
    }
    if (found.length > 1) {
      logger.warn("Multiple files found with same name; using newest", {
        name: params.name,
        count: found.length,
      });
    }
    const sorted = found.sort((a, b) => b.createdTime.localeCompare(a.createdTime));
    const newest = sorted[0];
    if (newest === undefined) throw new Error("listByName returned empty after length check");
    return this.client.updateFile({ fileId: newest.fileId, content: params.content });
  }
}
