import {
  APP_NAME,
  APP_VERSION,
  APP_DESCRIPTION,
  API_PREFIX,
  API_VERSION,
  LICENSE_ISSUER,
  ENCRYPTION_SALT,
  WEBHOOK_HEADER_PREFIX,
} from './app.constants';

describe('app.constants', () => {
  describe('all exported constants are defined and non-empty strings', () => {
    const constants: [string, unknown][] = [
      ['APP_NAME', APP_NAME],
      ['APP_VERSION', APP_VERSION],
      ['APP_DESCRIPTION', APP_DESCRIPTION],
      ['API_PREFIX', API_PREFIX],
      ['API_VERSION', API_VERSION],
      ['LICENSE_ISSUER', LICENSE_ISSUER],
      ['ENCRYPTION_SALT', ENCRYPTION_SALT],
      ['WEBHOOK_HEADER_PREFIX', WEBHOOK_HEADER_PREFIX],
    ];

    it.each(constants)('%s is a non-empty string', (_name, value) => {
      expect(typeof value).toBe('string');
      expect((value as string).length).toBeGreaterThan(0);
    });
  });

  describe('APP_NAME', () => {
    it('equals "Licencia"', () => {
      expect(APP_NAME).toBe('Licencia');
    });
  });

  describe('APP_VERSION', () => {
    it('matches semver pattern (major.minor.patch)', () => {
      // Accepts optional pre-release / build metadata after the patch segment
      expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+/);
    });
  });

  describe('API_PREFIX', () => {
    it('equals "api"', () => {
      expect(API_PREFIX).toBe('api');
    });
  });

  describe('API_VERSION', () => {
    it('equals "1"', () => {
      expect(API_VERSION).toBe('1');
    });
  });

  describe('LICENSE_ISSUER', () => {
    it('equals "licencia"', () => {
      expect(LICENSE_ISSUER).toBe('licencia');
    });
  });

  describe('ENCRYPTION_SALT', () => {
    it('is a stable, non-trivial salt string', () => {
      expect(ENCRYPTION_SALT.length).toBeGreaterThan(8);
    });
  });

  describe('WEBHOOK_HEADER_PREFIX', () => {
    it('starts with "X-"', () => {
      expect(WEBHOOK_HEADER_PREFIX).toMatch(/^X-/);
    });

    it('equals "X-Licencia"', () => {
      expect(WEBHOOK_HEADER_PREFIX).toBe('X-Licencia');
    });
  });
});
