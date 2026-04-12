import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EncryptionService } from './encryption.service';

// Helper to build a module with a given encryption key value (or undefined)
async function buildModule(keyValue: string | undefined): Promise<EncryptionService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EncryptionService,
      {
        provide: ConfigService,
        useValue: {
          get: jest.fn().mockReturnValue(keyValue),
        },
      },
    ],
  }).compile();

  return module.get<EncryptionService>(EncryptionService);
}

describe('EncryptionService', () => {
  const VALID_KEY = 'test-encryption-key-32-bytes-long!!';

  describe('constructor', () => {
    it('throws when ENCRYPTION_KEY is missing', async () => {
      await expect(buildModule(undefined)).rejects.toThrow('ENCRYPTION_KEY must be set');
    });

    it('throws when ENCRYPTION_KEY is an empty string', async () => {
      await expect(buildModule('')).rejects.toThrow('ENCRYPTION_KEY must be set');
    });

    it('initialises without error when a key is provided', async () => {
      await expect(buildModule(VALID_KEY)).resolves.toBeInstanceOf(EncryptionService);
    });
  });

  describe('encrypt()', () => {
    let service: EncryptionService;

    beforeEach(async () => {
      service = await buildModule(VALID_KEY);
    });

    it('produces output in iv:tag:ciphertext format (three colon-separated hex segments)', () => {
      const result = service.encrypt('hello world');
      const parts = result.split(':');
      expect(parts).toHaveLength(3);
      // IV is 16 bytes → 32 hex chars
      expect(parts[0]).toMatch(/^[0-9a-f]{32}$/);
      // GCM auth tag is 16 bytes → 32 hex chars
      expect(parts[1]).toMatch(/^[0-9a-f]{32}$/);
      // Ciphertext is non-empty hex
      expect(parts[2]).toMatch(/^[0-9a-f]+$/);
    });

    it('produces non-empty output for an empty plaintext string', () => {
      const result = service.encrypt('');
      expect(result.split(':')).toHaveLength(3);
    });
  });

  describe('decrypt(encrypt(text)) roundtrip', () => {
    let service: EncryptionService;

    beforeEach(async () => {
      service = await buildModule(VALID_KEY);
    });

    it('recovers the original plaintext after encrypt → decrypt', () => {
      const plaintext = 'super secret value 🔐';
      expect(service.decrypt(service.encrypt(plaintext))).toBe(plaintext);
    });

    it('roundtrips an empty string', () => {
      expect(service.decrypt(service.encrypt(''))).toBe('');
    });

    it('roundtrips a multi-line PEM-like string', () => {
      const pem = '-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBg==\n-----END PRIVATE KEY-----\n';
      expect(service.decrypt(service.encrypt(pem))).toBe(pem);
    });
  });

  describe('non-determinism', () => {
    let service: EncryptionService;

    beforeEach(async () => {
      service = await buildModule(VALID_KEY);
    });

    it('two encryptions of the same plaintext produce different IVs', () => {
      const plaintext = 'same text every time';
      const enc1 = service.encrypt(plaintext);
      const enc2 = service.encrypt(plaintext);
      const iv1 = enc1.split(':')[0];
      const iv2 = enc2.split(':')[0];
      expect(iv1).not.toBe(iv2);
    });

    it('two encryptions of the same plaintext produce different ciphertexts', () => {
      const enc1 = service.encrypt('abc');
      const enc2 = service.encrypt('abc');
      expect(enc1).not.toBe(enc2);
    });
  });
});
