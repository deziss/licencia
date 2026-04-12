// ─── Single source of truth for app metadata ──────────────────────────────────
// Update ONLY this file when changing app name, version, or identifiers.
// All other files import from here.

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require('../../../package.json') as {
  name: string;
  version: string;
  description: string;
};

/** Human-readable product name shown in Swagger, logs, and emails */
export const APP_NAME = 'Licencia';

/** Semantic version pulled directly from package.json (e.g. "0.1.0") */
export const APP_VERSION: string = pkg.version;

/** One-line description used in Swagger docs */
export const APP_DESCRIPTION: string = pkg.description;

/** URL path prefix — all routes are served under /api */
export const API_PREFIX = 'api';

/** Default URI API version — routes become /api/v1/... */
export const API_VERSION = '1';

/** Issuer claim embedded in signed OFFLINE license JWTs */
export const LICENSE_ISSUER = 'licencia';

/** Salt used when deriving the AES-256 encryption key via scrypt */
export const ENCRYPTION_SALT = 'licencia-platform-salt';

/** HTTP header prefix for webhook deliveries (e.g. X-Licencia-Event) */
export const WEBHOOK_HEADER_PREFIX = 'X-Licencia';
