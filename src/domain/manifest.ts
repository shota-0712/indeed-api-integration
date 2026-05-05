import { toCompact, type DateISO } from "./reportDate.js";
import { csvFileName, csvDrivePath } from "./reportFileName.js";

export interface Manifest {
  source: "indeed_sponsored_jobs";
  report_date: DateISO;
  report_date_compact: string;
  report_version: string;
  report_id: string;
  csv_file_name: string;
  csv_drive_path: string;
  row_count: number;
  fetched_at: string;
  status: "success" | "failed";
  error_message: string | null;
}

export interface BuildManifestParams {
  reportDate: DateISO;
  reportVersion: number;
  reportId: string;
  rowCount: number;
  fetchedAt: string;
  status: "success" | "failed";
  errorMessage?: string | null;
  csvFolderName?: string;
  rootFolderName?: string;
}

export function buildManifest(params: BuildManifestParams): Manifest {
  const {
    reportDate,
    reportVersion,
    reportId,
    rowCount,
    fetchedAt,
    status,
    errorMessage = null,
    csvFolderName = "csv",
    rootFolderName = "IndeedAPI",
  } = params;

  return {
    source: "indeed_sponsored_jobs",
    report_date: reportDate,
    report_date_compact: toCompact(reportDate),
    report_version: String(reportVersion),
    report_id: reportId,
    csv_file_name: csvFileName(reportDate, reportVersion),
    csv_drive_path: csvDrivePath(reportDate, reportVersion, csvFolderName, rootFolderName),
    row_count: rowCount,
    fetched_at: fetchedAt,
    status,
    error_message: errorMessage ?? null,
  };
}
