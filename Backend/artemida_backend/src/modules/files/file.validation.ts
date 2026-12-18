import 'dotenv/config';
import {
  UnsupportedMediaTypeException,
  UnprocessableEntityException,
  BadRequestException,
} from '@nestjs/common';
import { extname } from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
function limit(name: string, fallback: number, max: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    throw new Error('Invalid ' + name);
  return value;
}
export const fileSize = limit('FILE_MAX_BYTES', 10485760, 52428800);
export const files = limit('FILE_MAX_COUNT', 5, 50);
export const ttl = limit('FILE_ORPHAN_HOURS', 24, 720) * 3600000;
if (files * fileSize > 52428800) throw new Error('Upload batch exceeds 50 MiB');
export type Upload = { originalname: string; mimetype: string; buffer: Buffer };
const types = new Map(
  Object.entries({
    txt: 'text/plain',
    text: 'text/plain',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    pdf: 'application/pdf',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }),
);
export async function validateFile({ originalname, mimetype, buffer }: Upload) {
  const name = originalname.normalize('NFKC').trim();
  if (
    !name ||
    name.length > 180 ||
    /[\\/:"<>|?*\p{Cc}\p{Cf}]/u.test(name) ||
    name.startsWith('.') ||
    name.includes('..')
  )
    throw new BadRequestException('Unsafe filename');
  const ext = extname(name).slice(1).toLowerCase();
  if (types.get(ext) !== mimetype) throw new UnsupportedMediaTypeException();
  const detected = await fileTypeFromBuffer(buffer).catch(() => null);
  let valid = detected?.mime === mimetype;
  if (mimetype === 'text/plain') {
    const text = buffer.toString('utf8');
    valid =
      !!text.trim() &&
      Buffer.from(text).equals(buffer) &&
      !/\p{Cc}/u.test(text.replace(/[\t\r\n]/g, '')) &&
      !detected;
  }
  if (ext === 'xls')
    valid =
      detected?.ext === 'cfb' &&
      buffer.length >= 1024 &&
      ['Workbook', 'Book'].some((s) =>
        buffer.includes(Buffer.from(s + '\0', 'utf16le')),
      );
  if (ext === 'pdf')
    valid =
      valid &&
      buffer.subarray(0, 5).toString() === '%PDF-' &&
      buffer.subarray(-1024).includes('%%EOF') &&
      buffer.includes('startxref');
  if (ext === 'png')
    valid =
      valid &&
      buffer.length >= 45 &&
      buffer.subarray(12, 16).toString() === 'IHDR' &&
      buffer.subarray(-8, -4).toString() === 'IEND';
  if (mimetype === 'image/jpeg')
    valid =
      valid &&
      buffer.includes(Buffer.from([255, 218])) &&
      buffer.subarray(-2).equals(Buffer.from([255, 217]));
  if (ext === 'docx' || ext === 'xlsx')
    valid =
      valid &&
      buffer.includes('[Content_Types].xml') &&
      buffer.includes(
        ext === 'docx' ? 'word/document.xml' : 'xl/workbook.xml',
      ) &&
      buffer.includes(Buffer.from([80, 75, 5, 6]));
  if (!valid)
    throw new UnprocessableEntityException('File content does not match type');
  return {
    fileName: name,
    fileSize: buffer.length,
    fileType: mimetype,
    content: new Uint8Array(buffer),
  };
}
