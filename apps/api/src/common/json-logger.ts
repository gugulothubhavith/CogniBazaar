import type { LoggerService } from "@nestjs/common";

/**
 * Structured JSON logger → stdout. For self-hosted / Docker deployments these
 * lines are captured by `docker logs` (or any file/stdout sink) — no external
 * service (Sentry/OTel) required. Enabled in production via main.ts.
 */
export class JsonLogger implements LoggerService {
  private emit(level: string, message: unknown, params: unknown[]) {
    // Nest passes the context as the last string param.
    const context =
      params.length && typeof params[params.length - 1] === "string"
        ? (params[params.length - 1] as string)
        : undefined;
    const line = {
      ts: new Date().toISOString(),
      level,
      context,
      msg: message instanceof Error ? message.message : message,
      ...(message instanceof Error ? { stack: message.stack } : {}),
    };
    process.stdout.write(`${JSON.stringify(line)}\n`);
  }

  log(message: unknown, ...params: unknown[]) {
    this.emit("info", message, params);
  }
  error(message: unknown, ...params: unknown[]) {
    this.emit("error", message, params);
  }
  warn(message: unknown, ...params: unknown[]) {
    this.emit("warn", message, params);
  }
  debug(message: unknown, ...params: unknown[]) {
    this.emit("debug", message, params);
  }
  verbose(message: unknown, ...params: unknown[]) {
    this.emit("verbose", message, params);
  }
}
