export const loggerConfig = {
  color: !process.env.NO_COLOR,
  hideDebug: process.env.NODE_ENV === "production",
};
