# Nest Crypto API

A small NestJS HTTP service with two APIs:

- `POST /get-encrypt-data` encrypts a text with a new AES key, and encrypts that key with an RSA private key.
- `POST /get-decrypt-data` gets the AES key back with the RSA public key, and decrypts the text.

API documentation (Swagger): `http://localhost:3000/api-docs`

## Requirements

- Node.js 24 and npm (tested with Node 24.14.0 and npm 11.9.0)

On Node 24.14.0, `npm install` prints `EBADENGINE` warnings because the Nest CLI asks for Node 24.15 or newer. Build, tests and start still worked.

## Setup

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Generate an RSA key pair at <https://cryptotools.net/rsagen> (PEM format, 2048 bits is a good size).

3. Create your `.env` file:

   ```bash
   cp .env.example .env
   ```

4. Open `.env` and paste both keys, including the `BEGIN` and `END` lines, between the double quotes. A key can also be written on one line with `\n` for the line breaks.

| Variable      | Required | Description              |
| ------------- | -------- | ------------------------ |
| `PRIVATE_KEY` | yes      | RSA private key (PEM)    |
| `PUBLIC_KEY`  | yes      | RSA public key (PEM)     |
| `PORT`        | no       | HTTP port, default `3000` |

The app refuses to start if a key is missing or invalid, or if the two keys are not a pair. `.env` is in `.gitignore`: never commit it.

## Start

Run these from the project folder, because `.env` is read from the current folder.

```bash
npm start            # development
npm run start:dev    # development, restarts when files change

npm run build        # production
npm run start:prod
```

## Test

```bash
npm test             # unit tests
npm run test:e2e     # tests over real HTTP
npm run lint
```

The tests create their own temporary keys, so they do not need `.env`.

## Examples

Encrypt:

```bash
curl -X POST http://localhost:3000/get-encrypt-data \
  -H 'Content-Type: application/json' \
  -d '{"payload":"Hello"}'
```

```json
{ "successful": true, "error_code": "", "data": { "data1": "...", "data2": "..." } }
```

Decrypt (replace the two values with the ones you got above):

```bash
curl -X POST http://localhost:3000/get-decrypt-data \
  -H 'Content-Type: application/json' \
  -d '{"data1":"PASTE_DATA1","data2":"PASTE_DATA2"}'
```

```json
{ "successful": true, "error_code": "", "data": { "payload": "Hello" } }
```

Rules:

- `payload` is required, a string of 0 to 2000 characters.
- `data1` and `data2` are required, non-empty strings.

## Errors

Every response has the same shape. For an error, `successful` is `false` and `data` is `null`:

```json
{ "successful": false, "error_code": "VALIDATION_ERROR", "data": null }
```

| `error_code`       | HTTP status | Meaning                                                   |
| ------------------ | ----------- | --------------------------------------------------------- |
| `""`               | 200         | Success                                                   |
| `VALIDATION_ERROR` | 400         | A field is missing or invalid, or the JSON is malformed   |
| `VALIDATION_ERROR` | 413, 415    | The request body is too large or uses an unsupported charset |
| `DECRYPT_FAILED`   | 400         | `data1` / `data2` cannot be decrypted                     |
| `NOT_FOUND`        | 404         | Unknown route                                             |
| `INTERNAL_ERROR`   | 500         | Unexpected server error (details are only in the server log) |

## Design notes

### Encrypting with the private key does not give confidentiality

Anyone who has the **public** key can decrypt `data1`, get the AES key, and then read `data2`. A public key is meant to be shared, so this does not keep the text secret. It is done this way only because the assignment asks for it.

Normally you do the opposite: encrypt the AES key with the **public** key (for example with RSA-OAEP), so that only the owner of the private key can read it.

It also does not prove who wrote the text: someone with the public key can recover the AES key, encrypt a different text, and send it with the original `data1`. Real proof of origin needs a digital signature over the data.

### Other choices

- Only the built-in Node.js `crypto` module is used.
- Every request gets a new AES-256 key (32 random bytes as a base64 string) and a new 12-byte IV.
- AES-256-GCM detects a changed `data2`. `data2` is `base64(IV + auth tag + ciphertext)`.
- `data1` uses the default PKCS#1 v1.5 padding of `privateEncrypt`.
- All decrypt failures return the same `DECRYPT_FAILED`, so the response does not say which step failed.
- Characters are counted by `class-validator`'s `MaxLength`: an emoji such as 👋 counts as 1, and each Thai vowel or tone mark counts as 1.
- There is no authentication or rate limiting; they are not part of the assignment.
