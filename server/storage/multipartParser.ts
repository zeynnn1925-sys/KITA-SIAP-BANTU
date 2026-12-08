import path from 'node:path';
import type { Request } from 'express';

export const DEFAULT_MAX_MULTIPART_BYTES = 5 * 1024 * 1024; // 5 MB max total request payload
export const DEFAULT_MAX_MULTIPART_FILES = 4;
export const DEFAULT_MAX_MULTIPART_PARTS = 12;

export interface ParsedMultipartFile {
  fieldName: string;
  originalFilename: string;
  mimeType: string;
  buffer: Buffer;
}

export interface ParsedMultipartResult {
  fields: Record<string, string>;
  files: ParsedMultipartFile[];
}

export class MultipartParseError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'MultipartParseError';
    this.statusCode = statusCode;
  }
}

export function extractMultipartBoundary(contentTypeHeader: string | undefined): string {
  const raw = String(contentTypeHeader ?? '').trim();
  if (!raw.toLowerCase().startsWith('multipart/form-data')) {
    throw new MultipartParseError(
      'Header Content-Type harus multipart/form-data.',
      400
    );
  }
  const match = raw.match(/;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i);
  const boundary = (match?.[1] ?? match?.[2] ?? '').trim();
  if (!boundary || boundary.length > 120) {
    throw new MultipartParseError(
      'Boundary multipart/form-data tidak ditemukan atau tidak valid.',
      400
    );
  }
  return boundary;
}

async function readBoundedRequestBuffer(
  req: Request,
  maxBytes: number
): Promise<Buffer> {
  // Support environments/tests where body might already be buffered as Buffer
  if (Buffer.isBuffer((req as unknown as { body?: unknown }).body)) {
    const buf = (req as unknown as { body: Buffer }).body;
    if (buf.length > maxBytes) {
      throw new MultipartParseError(
        `Total ukuran upload (${buf.length} byte) melebihi batas maksimal ${maxBytes} byte.`,
        413
      );
    }
    return buf;
  }

  return await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        fail(
          new MultipartParseError(
            `Total ukuran request multipart (${total} byte) melebihi batas maksimal ${maxBytes} byte.`,
            413
          )
        );
        req.resume();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks, total));
    });

    req.on('aborted', () => {
      fail(new MultipartParseError('Upload dibatalkan oleh klien.', 400));
    });

    req.on('error', (err) => {
      fail(
        new MultipartParseError(
          err instanceof Error ? err.message : 'Gagal membaca stream upload.',
          400
        )
      );
    });
  });
}

function parseContentDisposition(headerValue: string): {
  name?: string;
  filename?: string;
} {
  const nameMatch = headerValue.match(/;\s*name="([^"]+)"/i);
  const filenameMatch = headerValue.match(/;\s*filename="([^"]*)"/i);
  const name = nameMatch?.[1]?.trim();
  const rawFilename = filenameMatch?.[1];
  const filename =
    rawFilename !== undefined
      ? path.basename(rawFilename.replace(/\0/g, '').trim())
      : undefined;
  return { name, filename };
}

export function parseMultipartBuffer(
  rawBody: Buffer,
  boundary: string,
  options?: { maxFiles?: number; maxParts?: number }
): ParsedMultipartResult {
  const maxFiles = options?.maxFiles ?? DEFAULT_MAX_MULTIPART_FILES;
  const maxParts = options?.maxParts ?? DEFAULT_MAX_MULTIPART_PARTS;

  const boundaryMarker = Buffer.from(`--${boundary}`, 'latin1');
  const headerTerminator = Buffer.from('\r\n\r\n', 'latin1');

  const firstIdx = rawBody.indexOf(boundaryMarker);
  if (firstIdx === -1) {
    throw new MultipartParseError('Payload multipart/form-data tidak mengandung boundary.', 400);
  }

  const fields: Record<string, string> = {};
  const files: ParsedMultipartFile[] = [];

  let cursor = firstIdx + boundaryMarker.length;
  let partCount = 0;

  while (cursor < rawBody.length) {
    // Check closing "--"
    if (
      cursor + 1 < rawBody.length &&
      rawBody[cursor] === 0x2d &&
      rawBody[cursor + 1] === 0x2d
    ) {
      break;
    }

    // Consume CRLF right after boundary marker
    if (
      cursor + 1 < rawBody.length &&
      rawBody[cursor] === 0x0d &&
      rawBody[cursor + 1] === 0x0a
    ) {
      cursor += 2;
    } else if (rawBody[cursor] === 0x0a) {
      cursor += 1;
    } else {
      throw new MultipartParseError('Struktur delimiter multipart/form-data rusak.', 400);
    }

    const headerEndIdx = rawBody.indexOf(headerTerminator, cursor);
    if (headerEndIdx === -1) {
      throw new MultipartParseError('Header bagian multipart/form-data tidak lengkap.', 400);
    }

    partCount += 1;
    if (partCount > maxParts) {
      throw new MultipartParseError(
        `Jumlah part multipart melebihi batas maksimal ${maxParts}.`,
        400
      );
    }

    const headerText = rawBody.subarray(cursor, headerEndIdx).toString('utf8');
    const bodyStart = headerEndIdx + headerTerminator.length;
    const nextBoundaryIdx = rawBody.indexOf(boundaryMarker, bodyStart);
    if (nextBoundaryIdx === -1) {
      throw new MultipartParseError('Penutup boundary multipart/form-data tidak ditemukan.', 400);
    }

    // Trim trailing CRLF (or LF) immediately preceding next boundary
    let bodyEnd = nextBoundaryIdx;
    if (
      bodyEnd >= bodyStart + 2 &&
      rawBody[bodyEnd - 2] === 0x0d &&
      rawBody[bodyEnd - 1] === 0x0a
    ) {
      bodyEnd -= 2;
    } else if (bodyEnd >= bodyStart + 1 && rawBody[bodyEnd - 1] === 0x0a) {
      bodyEnd -= 1;
    }

    const partBody = rawBody.subarray(bodyStart, bodyEnd);

    let contentDisposition = '';
    let contentType = 'application/octet-stream';
    for (const line of headerText.split(/\r?\n/)) {
      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;
      const key = line.slice(0, colonIdx).trim().toLowerCase();
      const val = line.slice(colonIdx + 1).trim();
      if (key === 'content-disposition') {
        contentDisposition = val;
      } else if (key === 'content-type') {
        contentType = val.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
      }
    }

    const disp = parseContentDisposition(contentDisposition);
    if (disp.name) {
      if (disp.filename !== undefined) {
        if (files.length >= maxFiles) {
          throw new MultipartParseError(
            `Maksimal ${maxFiles} file dapat diunggah per permintaan.`,
            400
          );
        }
        files.push({
          fieldName: disp.name,
          originalFilename: disp.filename || 'upload',
          mimeType: contentType,
          buffer: Buffer.from(partBody),
        });
      } else {
        fields[disp.name] = partBody.toString('utf8');
      }
    }

    cursor = nextBoundaryIdx + boundaryMarker.length;
  }

  return { fields, files };
}

export async function parseMultipartRequest(
  req: Request,
  options?: {
    maxBytes?: number;
    maxFiles?: number;
    maxParts?: number;
  }
): Promise<ParsedMultipartResult> {
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_MULTIPART_BYTES;
  const boundary = extractMultipartBoundary(req.header('content-type'));
  const rawBody = await readBoundedRequestBuffer(req, maxBytes);
  return parseMultipartBuffer(rawBody, boundary, {
    maxFiles: options?.maxFiles,
    maxParts: options?.maxParts,
  });
}
