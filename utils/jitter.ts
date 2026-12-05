// Adds a random +/- spread (default 10%) to a number, e.g. to spread out cache expiries.
export const withJitter = (value: number, spread = 0.1): number =>
  Math.max(1, Math.round(value * (1 + (Math.random() * 2 - 1) * spread)));
