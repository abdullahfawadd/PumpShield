import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export const number = (value: number, digits = 0) =>
  new Intl.NumberFormat("en-PK", { maximumFractionDigits: digits }).format(
    value,
  );
export const money = (value: number) => `Rs ${number(value, 2)}`;
export function compactRupees(value: number) {
  if (Math.abs(value) >= 10_000_000)
    return `Rs ${number(value / 10_000_000, 2)} crore`;
  if (Math.abs(value) >= 100_000)
    return `Rs ${number(value / 100_000, 2)} lakh`;
  return money(value);
}
const pakistanOffsetMs = 5 * 60 * 60 * 1000;

export function stationTimeInput(snapshot?: string) {
  const recorded = Date.parse(snapshot ?? "");
  const timestamp = Number.isFinite(recorded) ? recorded : Date.now();
  return new Date(timestamp + pakistanOffsetMs).toISOString().slice(0, 16);
}

export function stationTimeInstant(value: string) {
  const timestamp = Date.parse(`${value}+05:00`);
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value) ||
    !Number.isFinite(timestamp)
  ) {
    throw new Error("Enter a valid date and time in PKT.");
  }
  const normalized = new Date(timestamp + pakistanOffsetMs)
    .toISOString()
    .slice(0, 16);
  if (normalized !== value)
    throw new Error("Enter a valid date and time in PKT.");
  return new Date(timestamp).toISOString();
}

const stationTime = {
  timeZone: "Asia/Karachi",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
} as const;
const timeFormatter = new Intl.DateTimeFormat("en-PK", stationTime);
const dateFormatter = new Intl.DateTimeFormat("en-PK", {
  ...stationTime,
  day: "numeric",
  month: "short",
});
export const time = (value: number) => timeFormatter.format(value);
export const date = (value: string) => dateFormatter.format(new Date(value));
