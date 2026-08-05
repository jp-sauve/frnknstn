export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

function log(
  method: 'debug' | 'info' | 'warn' | 'error',
  namespace: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  const prefix = `[${namespace}]`;
  if (meta) {
    console[method](prefix, message, meta);
    return;
  }

  console[method](prefix, message);
}

export function createConsoleLogger(namespace = 'frnknstn'): Logger {
  return {
    debug: (message, meta) => log('debug', namespace, message, meta),
    info: (message, meta) => log('info', namespace, message, meta),
    warn: (message, meta) => log('warn', namespace, message, meta),
    error: (message, meta) => log('error', namespace, message, meta),
  };
}
