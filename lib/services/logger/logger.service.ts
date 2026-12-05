import { config } from "@/config";

type LogLevel = "debug" | "info" | "success" | "warn" | "error";

// ANSI colors per level (terminal only).
const COLORS: Record<LogLevel, string> = {
  debug: "\x1b[90m", // gray
  info: "\x1b[36m", // cyan
  success: "\x1b[32m", // green
  warn: "\x1b[33m", // yellow
  error: "\x1b[31m", // red
};
const RESET = "\x1b[0m";

const CONSOLE: Record<LogLevel, "log" | "info" | "warn" | "error"> = {
  debug: "log",
  info: "info",
  success: "log",
  warn: "warn",
  error: "error",
};

export class LoggerService {
  private readonly useColor = typeof window === "undefined" && config.logger.color;
  private readonly hideDebug = config.logger.hideDebug;

  constructor(private readonly scope?: string) {}

  // Returns a new logger tagged with a scope: logger.child("tenant-db")
  child(scope: string): LoggerService {
    return new LoggerService(scope);
  }

  debug(message: string, ...data: unknown[]): void {
    this.write("debug", message, data);
  }

  info(message: string, ...data: unknown[]): void {
    this.write("info", message, data);
  }

  success(message: string, ...data: unknown[]): void {
    this.write("success", message, data);
  }

  warn(message: string, ...data: unknown[]): void {
    this.write("warn", message, data);
  }

  error(message: string, ...data: unknown[]): void {
    this.write("error", message, data);
  }

  private write(level: LogLevel, message: string, data: unknown[]): void {
    if (level === "debug" && this.hideDebug) return;
    const tag = this.scope ? ` [${this.scope}]` : "";
    const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(7)}${tag} ${message}`;
    console[CONSOLE[level]](this.useColor ? `${COLORS[level]}${line}${RESET}` : line, ...data);
  }
}

export const logger = new LoggerService();
