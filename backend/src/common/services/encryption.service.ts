import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { ENCRYPTION_SALT } from '../constants/app.constants';

@Injectable()
export class EncryptionService {
  private readonly masterKey: Buffer;

  constructor(private configService: ConfigService) {
    const key = this.configService.get<string>('encryption.key');
    if (!key) {
      throw new Error('ENCRYPTION_KEY must be set');
    }
    // Use HKDF to derive a strong 32-byte key from the master secret
    this.masterKey = Buffer.from(
      crypto.hkdfSync(
        'sha512',
        key,
        ENCRYPTION_SALT,
        'licencia-encryption-v1',
        32,
      ),
    );
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12); // 96-bit nonce for ChaCha20
    const cipher = crypto.createCipheriv('chacha20-poly1305', this.masterKey, iv, {
      authTagLength: 16,
    } as any);

    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);

    const tag = (cipher as any).getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(stored: string): string {
    try {
      const [ivHex, tagHex, ciphertextHex] = stored.split(':');
      if (!ivHex || !tagHex || !ciphertextHex) {
        throw new Error('Invalid encrypted format');
      }

      const iv = Buffer.from(ivHex, 'hex');
      const tag = Buffer.from(tagHex, 'hex');
      const ciphertext = Buffer.from(ciphertextHex, 'hex');

      const decipher = crypto.createDecipheriv('chacha20-poly1305', this.masterKey, iv, {
        authTagLength: 16,
      } as any);
      (decipher as any).setAuthTag(tag);

      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);

      return decrypted.toString('utf8');
    } catch (err) {
      throw new Error(`Decryption failed: ${err.message}`);
    }
  }

  /**
   * Generates a secure hash of a value using SHA-512 (Modern robust standard)
   */
  hash(value: string): string {
    return crypto.createHash('sha512').update(value).digest('hex');
  }
}
