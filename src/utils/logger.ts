const SENSITIVE_KEY_PATTERN = /token|secret|authorization|client_secret/i;

type LogValue = string | number | boolean | null | undefined | LogObject | LogValue[];
type LogObject = { [key: string]: LogValue };

function maskSensitive(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(maskSensitive);
  }
  if (typeof value === "object") {
    const masked: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      masked[k] = SENSITIVE_KEY_PATTERN.test(k) ? "[MASKED]" : maskSensitive(v);
    }
    return masked;
  }
  return value;
}

function log(level: "INFO" | "WARN" | "ERROR", message: string, context?: unknown): void {
  const entry: Record<string, unknown> = {
    severity: level,
    message,
    timestamp: new Date().toISOString(),
  };
  if (context !== undefined) {
    entry["context"] = maskSensitive(context);
  }
  const output = JSON.stringify(entry);
  if (level === "ERROR") {
    process.stderr.write(output + "\n");
  } else {
    process.stdout.write(output + "\n");
  }
}

export const logger = {
  info(message: string, context?: unknown): void {
    log("INFO", message, context);
  },
  warn(message: string, context?: unknown): void {
    log("WARN", message, context);
  },
  error(message: string, context?: unknown): void {
    log("ERROR", message, context);
  },
};
