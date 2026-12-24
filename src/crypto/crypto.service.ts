import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  KeyObject,
  privateEncrypt,
  publicDecrypt,
  randomBytes,
} from 'node:crypto';
import { DecryptFailedException } from '../common/http-exception.filter.js';
import { DecryptDataDto, EncryptDataDto } from './crypto.dto.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

@Injectable()
export class CryptoService {
  private readonly privateKey: KeyObject;
  private readonly publicKey: KeyObject;

  // Keys are loaded once at startup, so a bad configuration stops the app immediately.
  constructor(config: ConfigService) {
    this.privateKey = loadKey(config, 'PRIVATE_KEY');
    this.publicKey = loadKey(config, 'PUBLIC_KEY');

    if (!createPublicKey(this.privateKey).equals(this.publicKey)) {
      throw new Error('PRIVATE_KEY and PUBLIC_KEY are not a matching pair');
    }
  }

  encrypt(payload: string): EncryptDataDto {
    // A new AES-256 key (32 random bytes, written as base64) and IV for every request.
    const aesKey = randomBytes(32).toString('base64');
    const iv = randomBytes(IV_LENGTH);

    const cipher = createCipheriv(
      ALGORITHM,
      Buffer.from(aesKey, 'base64'),
      iv,
      {
        authTagLength: TAG_LENGTH,
      },
    );
    const ciphertext = Buffer.concat([
      cipher.update(payload, 'utf8'),
      cipher.final(),
    ]);

    return {
      data1: privateEncrypt(this.privateKey, Buffer.from(aesKey)).toString(
        'base64',
      ),
      // getAuthTag() is only available after final().
      data2: Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
        'base64',
      ),
    };
  }

  decrypt(data1: string, data2: string): DecryptDataDto {
    try {
      const aesKey = publicDecrypt(
        this.publicKey,
        Buffer.from(data1, 'base64'),
      ).toString();

      // data2 layout: IV (12 bytes) | auth tag (16 bytes) | ciphertext
      const bytes = Buffer.from(data2, 'base64');
      const iv = bytes.subarray(0, IV_LENGTH);
      const tag = bytes.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
      const ciphertext = bytes.subarray(IV_LENGTH + TAG_LENGTH);

      const decipher = createDecipheriv(
        ALGORITHM,
        Buffer.from(aesKey, 'base64'),
        iv,
        {
          authTagLength: TAG_LENGTH,
        },
      );
      decipher.setAuthTag(tag);
      // final() throws if the key, IV, tag or ciphertext is wrong.
      const payload = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);

      return { payload: payload.toString('utf8') };
    } catch {
      // One generic error: do not tell the caller which step failed.
      throw new DecryptFailedException();
    }
  }
}

function loadKey(
  config: ConfigService,
  name: 'PRIVATE_KEY' | 'PUBLIC_KEY',
): KeyObject {
  // Accept real line breaks or the two characters "\n".
  const pem = config.get<string>(name)?.replace(/\\n/g, '\n');
  if (!pem) {
    throw new Error(`${name} is not set. Add it to .env (see README).`);
  }
  // createPublicKey() also accepts a private key, so check for that mistake here.
  if (name === 'PUBLIC_KEY' && pem.includes('PRIVATE KEY')) {
    throw new Error('PUBLIC_KEY contains a private key');
  }

  let key: KeyObject;
  try {
    key = name === 'PRIVATE_KEY' ? createPrivateKey(pem) : createPublicKey(pem);
  } catch {
    throw new Error(`${name} is not a valid PEM key`);
  }
  if (key.asymmetricKeyType !== 'rsa') {
    throw new Error(`${name} must be an RSA key`);
  }
  return key;
}
