import { Readable } from "node:stream";
import { google } from "googleapis";

const FOLDER_MIME = "application/vnd.google-apps.folder";

export interface DriveFileRecord {
  fileId: string;
  createdTime: string;
}

export interface DriveClient {
  listByName(params: { name: string; parentId: string }): Promise<DriveFileRecord[]>;
  createFolder(params: { name: string; parentId: string }): Promise<DriveFileRecord>;
  createFile(params: {
    name: string;
    parentId: string;
    mimeType: string;
    content: Readable;
  }): Promise<DriveFileRecord>;
  updateFile(params: { fileId: string; content: Readable }): Promise<DriveFileRecord>;
}

export class GoogleDriveClient implements DriveClient {
  private readonly drive;

  constructor() {
    const auth = new google.auth.GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/drive.file"],
    });
    this.drive = google.drive({ version: "v3", auth });
  }

  async listByName(params: { name: string; parentId: string }): Promise<DriveFileRecord[]> {
    const q = `name='${params.name}' and '${params.parentId}' in parents and trashed=false`;
    const res = await this.drive.files.list({
      q,
      fields: "files(id,createdTime)",
      orderBy: "createdTime desc",
    });
    const files = res.data.files ?? [];
    return files
      .filter((f): f is { id: string; createdTime: string } => Boolean(f.id && f.createdTime))
      .map((f) => ({ fileId: f.id, createdTime: f.createdTime }));
  }

  async createFolder(params: { name: string; parentId: string }): Promise<DriveFileRecord> {
    const res = await this.drive.files.create({
      requestBody: {
        name: params.name,
        mimeType: FOLDER_MIME,
        parents: [params.parentId],
      },
      fields: "id,createdTime",
    });
    const id = res.data.id;
    const createdTime = res.data.createdTime;
    if (!id || !createdTime) {
      throw new Error("Drive API returned folder without id or createdTime");
    }
    return { fileId: id, createdTime };
  }

  async createFile(params: {
    name: string;
    parentId: string;
    mimeType: string;
    content: Readable;
  }): Promise<DriveFileRecord> {
    const res = await this.drive.files.create({
      requestBody: {
        name: params.name,
        parents: [params.parentId],
      },
      media: { mimeType: params.mimeType, body: params.content },
      fields: "id,createdTime",
    });
    const id = res.data.id;
    const createdTime = res.data.createdTime;
    if (!id || !createdTime) {
      throw new Error("Drive API returned file without id or createdTime");
    }
    return { fileId: id, createdTime };
  }

  async updateFile(params: { fileId: string; content: Readable }): Promise<DriveFileRecord> {
    const res = await this.drive.files.update({
      fileId: params.fileId,
      media: { body: params.content },
      fields: "id,createdTime",
    });
    const id = res.data.id;
    const createdTime = res.data.createdTime;
    if (!id || !createdTime) {
      throw new Error("Drive API returned updated file without id or createdTime");
    }
    return { fileId: id, createdTime };
  }
}
