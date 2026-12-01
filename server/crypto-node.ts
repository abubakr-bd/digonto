import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { CryptoPort } from '../shared/crypto';

export function createNodeCrypto(): CryptoPort {
  return {
    runtime: 'node',
    randomHex(bytes: number) {
      return randomBytes(bytes).toString('hex');
    },
    sha256Hex(input: string) {
      return createHash('sha256').update(input).digest('hex');
    },
    hashPassword(password: string) {
      const salt = randomBytes(16).toString('hex');
      const hash = scryptSync(password, salt, 64).toString('hex');
      return `scrypt$${salt}$${hash}`;
    },
    verifyPassword(password: string, stored: string) {
      const parts = stored.split('$');
      if (parts.length !== 3) return false;
      const [scheme, salt, hash] = parts;
      if (scheme === 'demo') {
        // Fallback for records created by the browser runtime.
        const digest = createHash('sha256');
        let h = salt + ':' + password;
        for (let i = 0; i < 2000; i++) h = digest.copy().update(h + salt).digest('hex');
        return h === hash;
      }
      if (scheme !== 'scrypt') return false;
      const candidate = scryptSync(password, salt, 64);
      const expected = Buffer.from(hash, 'hex');
      if (candidate.length !== expected.length) return false;
      return timingSafeEqual(candidate, expected);
    },
  };
}
