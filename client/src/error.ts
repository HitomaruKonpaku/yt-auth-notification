import i18next from 'i18next';

type ErrorHandler = (key: string, title: string, message: string) => void;

let handler: ErrorHandler | null = null;

export function setErrorHandler(fn: ErrorHandler): void {
  handler = fn;
}

export function notifyApiError(
  method: string,
  path: string,
  message: string,
): void {
  handler?.(`${method}:${path}`, i18next.t('Error.Api'), `${method} ${path}: ${message}`);
}
