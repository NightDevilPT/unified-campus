// "logoUrl" -> "logo url", "failed_sign_in" -> "failed sign in"
export const humanize = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .toLowerCase()
    .trim();

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// A value as it reads inside a sentence: text in quotes, yes/no, "empty" for nothing, long text cut.
// "Platform Owner" -> "PO" (up to two letters, for avatars).
export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

export const formatValue = (value: unknown, max = 60): string => {
  if (value === null || value === undefined || value === "") return "empty";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "number") return String(value);
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const short = text.length > max ? `${text.slice(0, max)}...` : text;
  return typeof value === "string" ? `"${short}"` : short;
};

// ["a", "b", "c"] -> "a, b and c"
export const joinList = (items: string[]): string =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

// Escapes text before it is put inside HTML, so user values cannot inject markup.
export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// A LIKE pattern that finds `text` anywhere. The characters that mean something in LIKE (% _ \) are
// escaped, so a search for "50%" finds "50%".
export const likePattern = (text: string): string => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
