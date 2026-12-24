import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync } from 'node:crypto';
import { DecryptFailedException } from '../common/http-exception.filter.js';
import { CryptoService } from './crypto.service.js';

// Temporary keys, generated in memory. The tests never read .env.
function generateKeys() {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  });
}

// A stand-in for ConfigService that only knows the values given here.
function createService(env: Record<string, string | undefined>) {
  return new CryptoService({
    get: (name: string) => env[name],
  } as ConfigService);
}

// Flip one bit of the decoded bytes, so the value really changes.
function tamper(base64: string) {
  const bytes = Buffer.from(base64, 'base64');
  bytes[bytes.length - 1] ^= 1;
  return bytes.toString('base64');
}

describe('CryptoService', () => {
  const { privateKey, publicKey } = generateKeys();
  const service = createService({
    PRIVATE_KEY: privateKey,
    PUBLIC_KEY: publicKey,
  });

  it.each([
    ['ASCII', 'Hello, World!'],
    ['Thai and emoji', 'สวัสดีครับ 👋🔐'],
    ['empty string', ''],
    ['2000 characters', 'a'.repeat(2000)],
  ])('round trip: %s', (_name, payload) => {
    const { data1, data2 } = service.encrypt(payload);

    expect(service.decrypt(data1, data2)).toEqual({ payload });
  });

  it('gives a different result each time for the same payload', () => {
    const first = service.encrypt('same');
    const second = service.encrypt('same');

    expect(first.data1).not.toBe(second.data1);
    expect(first.data2).not.toBe(second.data2);
  });

  describe('decrypt failures', () => {
    const a = service.encrypt('first request');
    const b = service.encrypt('second request');

    it.each([
      ['tampered data1', tamper(a.data1), a.data2],
      ['tampered data2', a.data1, tamper(a.data2)],
      ['data2 too short', a.data1, 'AAAA'],
      ['data1 is not encrypted data', 'not-a-key', a.data2],
      ['data1 and data2 from different requests', a.data1, b.data2],
    ])('%s', (_name, data1, data2) => {
      expect(() => service.decrypt(data1, data2)).toThrow(
        DecryptFailedException,
      );
    });
  });

  describe('startup', () => {
    it('accepts keys written with literal \\n', () => {
      const oneLine = (pem: string) => pem.replace(/\n/g, '\\n');

      expect(() =>
        createService({
          PRIVATE_KEY: oneLine(privateKey),
          PUBLIC_KEY: oneLine(publicKey),
        }),
      ).not.toThrow();
    });

    it.each([
      [
        'missing private key',
        { PUBLIC_KEY: publicKey },
        'PRIVATE_KEY is not set',
      ],
      [
        'missing public key',
        { PRIVATE_KEY: privateKey },
        'PUBLIC_KEY is not set',
      ],
      [
        'invalid PEM',
        { PRIVATE_KEY: 'abc', PUBLIC_KEY: publicKey },
        'PRIVATE_KEY is not a valid',
      ],
      [
        'private key used as public key',
        { PRIVATE_KEY: privateKey, PUBLIC_KEY: privateKey },
        'contains a private key',
      ],
      [
        'keys from different pairs',
        { PRIVATE_KEY: privateKey, PUBLIC_KEY: generateKeys().publicKey },
        'not a matching pair',
      ],
    ])('fails on %s', (_name, env, message) => {
      expect(() => createService(env)).toThrow(message);
    });
  });
});
