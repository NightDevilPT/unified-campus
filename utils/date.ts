// "2027-03-31" (or an ISO time) -> "31 Mar 2027". Empty or invalid input gives "-".
export const formatDate = (value: string | Date | null | undefined): string => {
  if (!value) return "-";
  const date =
    typeof value === "string" && value.length === 10
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const DAY = 86_400_000;
const at = (day: string) => new Date(`${day}T00:00:00`).getTime();
const today = () => at(new Date().toLocaleDateString("en-CA")); // local date as YYYY-MM-DD

// Whole days from today until a "YYYY-MM-DD" date. Negative once it has passed.
export const daysLeft = (until: string): number =>
  Math.round((at(until) - today()) / DAY);

// How much of the period from -> until has passed, 0 to 100.
export const percentElapsed = (from: string, until: string): number => {
  const total = at(until) - at(from);
  if (total <= 0) return 100;
  return Math.min(
    100,
    Math.max(0, Math.round(((today() - at(from)) / total) * 100)),
  );
};

// A date (or an ISO text) as "YYYY-MM-DD", the way dates are saved and compared.
export const isoDay = (value: Date | string): string =>
  (typeof value === "string" ? value : value.toISOString()).slice(0, 10);

// The day `days` from today as "YYYY-MM-DD".
export const dateAfterDays = (days: number): string =>
  isoDay(new Date(Date.now() + days * 86_400_000));

// "13 Dec 2026 by Name" (either part may be missing).
export const formatDateBy = (iso: string | null, by: string | null): string =>
  [iso ? formatDate(iso) : null, by].filter(Boolean).join(" by ");

// An ISO time as "13 Dec 2026, 14:41" in the viewer's time zone. Empty or invalid input gives "-".
export const formatDateTime = (
  value: string | Date | null | undefined,
): string => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// "Today", "Yesterday", "3 days ago", or the date once it is a week old.
export const relativeDay = (value: string | Date): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const days = Math.round(
    (today() -
      new Date(date.toLocaleDateString("en-CA") + "T00:00:00").getTime()) /
      DAY,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? `${days} days ago` : formatDate(date);
};

// "2027-03-31" -> that day at local midnight. Empty or invalid input gives undefined.
export const parseDay = (
  value: string | null | undefined,
): Date | undefined => {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

// A date picked in a calendar as "YYYY-MM-DD" of the LOCAL day (isoDay uses UTC and would give the day before in
// time zones ahead of UTC).
export const toDay = (date: Date): string => date.toLocaleDateString("en-CA");

// The day `days` after a "YYYY-MM-DD" day (negative: before), as "YYYY-MM-DD".
export const shiftDay = (day: string, days: number): string => {
  const date = parseDay(day) ?? new Date();
  date.setDate(date.getDate() + days);
  return toDay(date);
};
