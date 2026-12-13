// Payment rules of the platform. Read when used.
export const paymentConfig = {
  // true: an institution cannot be activated before one of its payments is verified.
  get requiredToActivate(): boolean {
    return process.env.PAYMENT_REQUIRED_TO_ACTIVATE?.trim() === "true";
  },
};
