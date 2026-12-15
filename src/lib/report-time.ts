const timestamp = new Intl.DateTimeFormat("en-PK", {
  timeZone: "Asia/Karachi",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function reportTime(value?: string | null) {
  const instant = Date.parse(value ?? "");
  return Number.isFinite(instant) ? timestamp.format(instant) : "Unavailable";
}

export function reportDay(value?: string | null) {
  const instant = Date.parse(value ?? "");
  if (!Number.isFinite(instant)) return "";
  return dayFormatter.format(instant);
}

const dayFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
