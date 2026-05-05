import type { Manifest } from "../domain/manifest.js";

export interface SaveResult {
  fileId: string;
  fileName: string;
  drivePath: string;
}

export interface Storage {
  saveCsv(input: { reportDate: string; content: Buffer }): Promise<SaveResult>;

  saveManifest(input: { reportDate: string; manifest: Manifest }): Promise<SaveResult>;
}
