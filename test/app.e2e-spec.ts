import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { generateKeyPairSync } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { CryptoService } from '../src/crypto/crypto.service.js';

describe('API (e2e)', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    // Temporary keys. Variables set here win over anything in a local .env.
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    });
    process.env.PRIVATE_KEY = privateKey;
    process.env.PUBLIC_KEY = publicKey;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupApp(app);
    await app.listen(0); // any free port
    url = await app.getUrl();
  });

  afterAll(() => app.close());

  const post = (path: string, body: object) =>
    request(url).post(path).send(body);
  const failure = (errorCode: string) => ({
    successful: false,
    error_code: errorCode,
    data: null,
  });

  it('encrypts and decrypts with status 200', async () => {
    const payload = 'Hello สวัสดี 👋';

    const encrypted = await post('/get-encrypt-data', { payload }).expect(200);
    expect(encrypted.body).toEqual({
      successful: true,
      error_code: '',
      data: { data1: expect.any(String), data2: expect.any(String) },
    });

    const decrypted = await post(
      '/get-decrypt-data',
      encrypted.body.data,
    ).expect(200);
    expect(decrypted.body).toEqual({
      successful: true,
      error_code: '',
      data: { payload },
    });
  });

  it.each(['', 'a'.repeat(2000)])(
    'accepts a payload at the length limits',
    async (payload) => {
      await post('/get-encrypt-data', { payload }).expect(200);
    },
  );

  it.each([
    ['2001 characters', { payload: 'a'.repeat(2001) }],
    ['missing payload', {}],
    ['null payload', { payload: null }],
    ['number payload', { payload: 123 }],
    ['object payload', { payload: {} }],
    ['array body', []],
    ['array of objects body', [{ payload: 'x' }]],
  ])('rejects %s', async (_name, body) => {
    const response = await post('/get-encrypt-data', body).expect(400);
    expect(response.body).toEqual(failure('VALIDATION_ERROR'));
  });

  it.each([
    ['missing data1', { data2: 'x' }],
    ['missing data2', { data1: 'x' }],
    ['empty data1', { data1: '', data2: 'x' }],
    ['empty data2', { data1: 'x', data2: '' }],
    ['number data1', { data1: 1, data2: 'x' }],
    ['array body', []],
  ])('rejects %s', async (_name, body) => {
    const response = await post('/get-decrypt-data', body).expect(400);
    expect(response.body).toEqual(failure('VALIDATION_ERROR'));
  });

  it('rejects a request without a body', async () => {
    const response = await request(url).post('/get-encrypt-data').expect(400);
    expect(response.body).toEqual(failure('VALIDATION_ERROR'));
  });

  it('rejects malformed JSON', async () => {
    const response = await request(url)
      .post('/get-encrypt-data')
      .set('Content-Type', 'application/json')
      .send('{"payload":')
      .expect(400);
    expect(response.body).toEqual(failure('VALIDATION_ERROR'));
  });

  it('returns DECRYPT_FAILED for data that cannot be decrypted', async () => {
    const response = await post('/get-decrypt-data', {
      data1: 'abc',
      data2: 'abc',
    }).expect(400);
    expect(response.body).toEqual(failure('DECRYPT_FAILED'));
  });

  it('returns NOT_FOUND for an unknown route', async () => {
    const response = await request(url).get('/nope').expect(404);
    expect(response.body).toEqual(failure('NOT_FOUND'));
  });

  it('returns INTERNAL_ERROR without details for an unexpected error', async () => {
    const spy = vi
      .spyOn(app.get(CryptoService), 'encrypt')
      .mockImplementation(() => {
        throw new Error('secret detail');
      });

    const response = await post('/get-encrypt-data', { payload: 'x' }).expect(
      500,
    );
    expect(response.body).toEqual(failure('INTERNAL_ERROR'));
    spy.mockRestore();
  });

  it('serves Swagger at /api-docs with both APIs', async () => {
    await request(url)
      .get('/api-docs')
      .expect(200)
      .expect('Content-Type', /html/);

    const document = await request(url).get('/api-docs-json').expect(200);
    expect(Object.keys(document.body.paths)).toEqual([
      '/get-encrypt-data',
      '/get-decrypt-data',
    ]);
  });
});
