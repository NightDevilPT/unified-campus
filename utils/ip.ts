// The client address of a request. Only trust headers the hosting proxy sets. The first
// x-forwarded-for entry is client-supplied (spoofable), so we take the last one, which the
// nearest proxy appended. Returns "unknown" when there is none.
export const clientIp = (headers: Headers): string => {
  const ip =
    headers.get("x-vercel-forwarded-for") ?? headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",").pop();
  return ip?.trim().slice(0, 64).replace(/[^\w.:]/g, "") || "unknown";
};
