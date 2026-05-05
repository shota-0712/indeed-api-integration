import { z } from "zod";

const configSchema = z.object({
  indeedClientId: z.string().min(1),
  indeedClientSecret: z.string().min(1),
  indeedEmployerId: z.string().min(1),
  googleDriveRootFolderId: z.string().min(1),
  googleDriveCsvFolderName: z.string().min(1).default("csv"),
  googleDriveJsonFolderName: z.string().min(1).default("json"),
  timezone: z.string().min(1).default("Asia/Tokyo"),
  reportVersion: z.coerce.number().int().positive().default(8),
  maxPollAttempts: z.coerce.number().int().positive().default(20),
  pollInitialDelayMs: z.coerce.number().int().positive().default(5000),
  pollMaxDelayMs: z.coerce.number().int().positive().default(60000),
  reportDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type Config = Readonly<z.infer<typeof configSchema>>;

let cachedConfig: Config | undefined;

export function getConfig(): Config {
  if (cachedConfig !== undefined) {
    return cachedConfig;
  }

  const result = configSchema.safeParse({
    indeedClientId: process.env["INDEED_CLIENT_ID"],
    indeedClientSecret: process.env["INDEED_CLIENT_SECRET"],
    indeedEmployerId: process.env["INDEED_EMPLOYER_ID"],
    googleDriveRootFolderId: process.env["GOOGLE_DRIVE_ROOT_FOLDER_ID"],
    googleDriveCsvFolderName: process.env["GOOGLE_DRIVE_CSV_FOLDER_NAME"],
    googleDriveJsonFolderName: process.env["GOOGLE_DRIVE_JSON_FOLDER_NAME"],
    timezone: process.env["TIMEZONE"],
    reportVersion: process.env["REPORT_VERSION"],
    maxPollAttempts: process.env["MAX_POLL_ATTEMPTS"],
    pollInitialDelayMs: process.env["POLL_INITIAL_DELAY_MS"],
    pollMaxDelayMs: process.env["POLL_MAX_DELAY_MS"],
    reportDate: process.env["REPORT_DATE"],
  });

  if (!result.success) {
    throw new Error(`Configuration validation failed:\n${result.error.message}`);
  }

  cachedConfig = result.data;
  return cachedConfig;
}

export function resetConfigCache(): void {
  cachedConfig = undefined;
}
