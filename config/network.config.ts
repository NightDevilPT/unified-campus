export const networkConfig = {
  // true only when the app runs behind a proxy or CDN that sets the client address headers itself
  // (Vercel, nginx, a load balancer). Then x-forwarded-for / x-real-ip are believed. When false they
  // are ignored, because any caller can send them, and every request counts as one client.
  trustProxy: process.env.TRUST_PROXY === "true",
};
