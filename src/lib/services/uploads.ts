import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { env } from '../env';
import { authorize, type Actor } from './actor';
import { record } from './audit';
import type { Db } from '../db';
import { DomainError } from './errors';

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const UPLOAD_NAME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
export const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;

/** Trusts the file's magic bytes, not its name or declared type. */
export function sniffImage(bytes: Uint8Array): keyof typeof CONTENT_TYPES | null {
  const starts = (...head: number[]) => head.every((byte, i) => bytes[i] === byte);
  if (starts(0xff, 0xd8, 0xff)) return 'jpg';
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  const tag = String.fromCharCode(...bytes.slice(8, 12));
  if (starts(0x52, 0x49, 0x46, 0x46) && tag === 'WEBP') return 'webp';
  return null;
}

/** Stores an image under a random name and returns its reference ("u:<name>"). */
export async function saveUpload(
  db: Db,
  actor: Actor | null,
  file: File,
  dir = env.uploadDir,
): Promise<string> {
  const user = authorize(actor, 'post.draft');
  if (file.size > MAX_UPLOAD_BYTES) throw new DomainError('Ảnh lớn hơn 2MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = sniffImage(bytes);
  if (!extension) throw new DomainError('Chỉ nhận ảnh JPG, PNG hoặc WebP.');
  const name = `${randomBytes(16).toString('hex')}.${extension}`;
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), bytes);
  record(db, user, 'media.upload', name, { bytes: bytes.length });
  return `u:${name}`;
}

export async function readUpload(name: string, dir = env.uploadDir) {
  if (!UPLOAD_NAME.test(name)) return null;
  try {
    const type = CONTENT_TYPES[name.split('.')[1] as keyof typeof CONTENT_TYPES];
    return { type, bytes: await readFile(resolve(dir, name)) };
  } catch {
    return null;
  }
}
