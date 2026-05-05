export type DateISO = string;
export type DateCompact = string;

export function toCompact(dateISO: DateISO): DateCompact {
  return dateISO.replace(/-/g, "");
}

export function toISO(dateCompact: DateCompact): DateISO {
  const y = dateCompact.slice(0, 4);
  const m = dateCompact.slice(4, 6);
  const d = dateCompact.slice(6, 8);
  return `${y}-${m}-${d}`;
}

export function getJstYesterday(timezone: string = "Asia/Tokyo"): DateISO {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: timezone }).format(yesterday);
}
