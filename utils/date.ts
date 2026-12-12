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
