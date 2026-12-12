export const loggerConfig = {
  color: !process.env.NO_COLOR,
  hideDebug: process.env.NODE_ENV === "production",
  // Only while developing: a 500 also carries the real error text (`error.debug`) so it can be fixed fast.
  exposeErrors: process.env.NODE_ENV === "development",
};
