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
