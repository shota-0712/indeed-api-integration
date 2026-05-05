import { toCompact, type DateISO } from "./reportDate.js";

export function csvFileName(reportDate: DateISO, reportVersion: number): string {
  return `indeed_sponsored_jobs_${toCompact(reportDate)}_v${reportVersion}.csv`;
}

export function jsonFileName(reportDate: DateISO, reportVersion: number): string {
  return `manifest_${toCompact(reportDate)}_v${reportVersion}.json`;
}

export function csvDrivePath(
  reportDate: DateISO,
  reportVersion: number,
  csvFolderName: string = "csv",
  rootFolderName: string = "IndeedAPI",
): string {
  return `${rootFolderName}/${csvFolderName}/${csvFileName(reportDate, reportVersion)}`;
}
