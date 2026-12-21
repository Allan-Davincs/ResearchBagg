import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import type { Env } from '../config/env.js';
import { keyedHash, safeEqual } from '../shared/crypto.js';

export type BucketKey = 'drafts' | 'published' | 'labs';

export interface ObjectInfo {
  size: number;
  contentType?: string;
}

export interface StorageDriver {
  bucketName(bucket: BucketKey): string;
  createUploadUrl(bucket: BucketKey, key: string, contentType: string, expiresIn: number): Promise<{ url: string; method: 'PUT'; headers: Record<string, string> }>;
  createDownloadUrl(bucket: BucketKey, key: string, options: { expiresIn: number; fileName?: string; disposition: 'inline' | 'attachment' }): Promise<string>;
  head(bucket: BucketKey, key: string): Promise<ObjectInfo | null>;
  readStart(bucket: BucketKey, key: string, bytes: number): Promise<Buffer>;
  readAll(bucket: BucketKey, key: string): Promise<Buffer>;
  put(bucket: BucketKey, key: string, body: Buffer, contentType: string): Promise<void>;
  copy(from: { bucket: BucketKey; key: string }, to: { bucket: BucketKey; key: string }): Promise<void>;
  delete(bucket: BucketKey, key: string): Promise<void>;
}

function dispositionHeader(disposition: 'inline' | 'attachment', fileName?: string) {
  const safe = (fileName ?? 'file').replace(/["\r\n]/g, '');
  return `${disposition}; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

export class R2Storage implements StorageDriver {
  private client: S3Client;
  private names: Record<BucketKey, string>;

  constructor(env: Env) {
    this.client = new S3Client({
      region: 'auto',
      endpoint: env.R2_ENDPOINT,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
    this.names = {
      drafts: env.R2_BUCKET_DRAFTS,
      published: env.R2_BUCKET_PUBLISHED,
      labs: env.R2_BUCKET_LABS,
    };
  }

  bucketName(bucket: BucketKey) {
    return this.names[bucket];
  }

  async createUploadUrl(bucket: BucketKey, key: string, contentType: string, expiresIn: number) {
    const url = await getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucketName(bucket), Key: key, ContentType: contentType }),
      { expiresIn },
    );
    return { url, method: 'PUT' as const, headers: { 'Content-Type': contentType } };
  }

  createDownloadUrl(
    bucket: BucketKey,
    key: string,
    options: { expiresIn: number; fileName?: string; disposition: 'inline' | 'attachment' },
  ) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucketName(bucket),
        Key: key,
        ResponseContentDisposition: dispositionHeader(options.disposition, options.fileName),
      }),
      { expiresIn: options.expiresIn },
    );
  }

  async head(bucket: BucketKey, key: string) {
    try {
      const result = await this.client.send(new HeadObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
      return { size: result.ContentLength ?? 0, contentType: result.ContentType };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404 || (error as Error).name === 'NotFound') return null;
      throw error;
    }
  }

  async readStart(bucket: BucketKey, key: string, bytes: number) {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucketName(bucket), Key: key, Range: `bytes=0-${bytes - 1}` }),
    );
    return Buffer.from(await result.Body!.transformToByteArray());
  }

  async readAll(bucket: BucketKey, key: string) {
    const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
    return Buffer.from(await result.Body!.transformToByteArray());
  }

  async put(bucket: BucketKey, key: string, body: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucketName(bucket), Key: key, Body: body, ContentType: contentType }),
    );
  }

  async copy(from: { bucket: BucketKey; key: string }, to: { bucket: BucketKey; key: string }) {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.bucketName(to.bucket),
        Key: to.key,
        CopySource: `${this.bucketName(from.bucket)}/${encodeURIComponent(from.key).replaceAll('%2F', '/')}`,
      }),
    );
  }

  async delete(bucket: BucketKey, key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
  }
}

/** Development storage on local disk. Signed URLs point back to the API and use FILE_URL_SIGNING_SECRET. */
export class LocalStorage implements StorageDriver {
  private names: Record<BucketKey, string>;

  constructor(
    private root: string,
    private secret: string,
    private publicUrl: string,
    env: Pick<Env, 'R2_BUCKET_DRAFTS' | 'R2_BUCKET_PUBLISHED' | 'R2_BUCKET_LABS'>,
  ) {
    this.names = {
      drafts: env.R2_BUCKET_DRAFTS,
      published: env.R2_BUCKET_PUBLISHED,
      labs: env.R2_BUCKET_LABS,
    };
  }

  bucketName(bucket: BucketKey) {
    return this.names[bucket];
  }

  filePath(bucket: BucketKey, key: string) {
    const base = path.resolve(this.root, this.bucketName(bucket));
    const target = path.resolve(base, key);
    if (!target.startsWith(base + path.sep)) throw new Error('Invalid object key');
    return target;
  }

  sign(parts: { method: string; bucket: BucketKey; key: string; expires: number; disposition?: string; fileName?: string }) {
    return keyedHash(
      this.secret,
      [parts.method, parts.bucket, parts.key, parts.expires, parts.disposition ?? '', parts.fileName ?? ''].join('|'),
      'file-url',
    );
  }

  verify(parts: { method: string; bucket: BucketKey; key: string; expires: number; disposition?: string; fileName?: string; signature: string }) {
    if (parts.expires < Math.floor(Date.now() / 1000)) return false;
    return safeEqual(this.sign(parts), parts.signature);
  }

  private url(method: string, bucket: BucketKey, key: string, expiresIn: number, disposition = '', fileName = '') {
    const expires = Math.floor(Date.now() / 1000) + expiresIn;
    const signature = this.sign({ method, bucket, key, expires, disposition, fileName });
    const params = new URLSearchParams({
      bucket,
      key,
      expires: String(expires),
      disposition,
      name: fileName,
      signature,
    });
    return `${this.publicUrl.replace(/\/$/, '')}/api/v1/storage/local?${params.toString()}`;
  }

  async createUploadUrl(bucket: BucketKey, key: string, contentType: string, expiresIn: number) {
    return {
      url: this.url('PUT', bucket, key, expiresIn),
      method: 'PUT' as const,
      headers: { 'Content-Type': contentType },
    };
  }

  async createDownloadUrl(
    bucket: BucketKey,
    key: string,
    options: { expiresIn: number; fileName?: string; disposition: 'inline' | 'attachment' },
  ) {
    return this.url('GET', bucket, key, options.expiresIn, options.disposition, options.fileName ?? 'file');
  }

  async head(bucket: BucketKey, key: string) {
    const file = this.filePath(bucket, key);
    if (!existsSync(file)) return null;
    const info = await stat(file);
    return { size: info.size };
  }

  async readStart(bucket: BucketKey, key: string, bytes: number) {
    const buffer = await readFile(this.filePath(bucket, key));
    return buffer.subarray(0, bytes);
  }

  readAll(bucket: BucketKey, key: string) {
    return readFile(this.filePath(bucket, key));
  }

  async put(bucket: BucketKey, key: string, body: Buffer) {
    const file = this.filePath(bucket, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  }

  async copy(from: { bucket: BucketKey; key: string }, to: { bucket: BucketKey; key: string }) {
    const target = this.filePath(to.bucket, to.key);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(this.filePath(from.bucket, from.key), target);
  }

  async delete(bucket: BucketKey, key: string) {
    await rm(this.filePath(bucket, key), { force: true });
  }

  stream(bucket: BucketKey, key: string) {
    return createReadStream(this.filePath(bucket, key));
  }
}

export function createStorage(env: Env): StorageDriver {
  if (env.STORAGE_DRIVER === 'local') {
    return new LocalStorage(env.LOCAL_STORAGE_DIR, env.FILE_URL_SIGNING_SECRET, env.API_PUBLIC_URL, env);
  }
  return new R2Storage(env);
}

export async function streamToBuffer(stream: Readable) {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}
