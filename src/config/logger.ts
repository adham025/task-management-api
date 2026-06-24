import { isTest } from './env';

/**
 * Tiny structured-ish logger. Intentionally minimal (no extra dependency) — the
 * point is a single import surface so we never sprinkle raw `console.log` calls
 * through the codebase and can swap in pino/winston later in exactly one place.
 */
type Level = 'info' | 'warn' | 'error' | 'debug';

function log(level: Level, message: string, meta?: unknown): void {
  if (isTest) return; // keep test output clean
  const time = new Date().toISOString();
  const line = `[${time}] ${level.toUpperCase()} ${message}`;
  const args = meta === undefined ? [line] : [line, meta];
  // eslint-disable-next-line no-console
  (console[level] ?? console.log)(...args);
}

export const logger = {
  info: (msg: string, meta?: unknown) => log('info', msg, meta),
  warn: (msg: string, meta?: unknown) => log('warn', msg, meta),
  error: (msg: string, meta?: unknown) => log('error', msg, meta),
  debug: (msg: string, meta?: unknown) => log('debug', msg, meta),
};
