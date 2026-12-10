import multer from 'multer';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { env } from '../config/env.js';
import { Errors } from '../utils/AppError.js';

const storage = multer.memoryStorage();

export const resumeUpload = multer({
  storage,
  limits: {
    fileSize: env.MAX_RESUME_SIZE_MB * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(Errors.badRequest('Only PDF resume files are supported.', null, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

export const audioUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('audio/') || file.mimetype === 'video/webm') {
      return cb(null, true);
    }
    return cb(
      Errors.badRequest('Only audio or WebM clip uploads are supported for transcription.', null, 'INVALID_FILE_TYPE')
    );
  },
});

export async function extractPdfText(buffer) {
  try {
    if (!buffer || buffer.length < 5 || Buffer.from(buffer).subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw Errors.badRequest(
        'Invalid PDF header. Please upload a genuine PDF resume document.',
        null,
        'INVALID_PDF'
      );
    }
    // Copy into an isolated zero-offset Uint8Array so pooled Node Buffers parse reliably
    const data = await pdfParse(new Uint8Array(buffer));
    const cleaned = (data.text || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      throw Errors.badRequest(
        'No readable text was found in this PDF. Please upload a text-based PDF resume (not a scanned image).',
        null,
        'EMPTY_PDF_TEXT'
      );
    }
    return cleaned;
  } catch (err) {
    if (err.code === 'EMPTY_PDF_TEXT' || err.code === 'INVALID_PDF') throw err;
    throw Errors.badRequest(
      'Could not parse this PDF file. Please upload a valid, non-corrupted PDF resume.',
      err.message,
      'INVALID_PDF'
    );
  }
}
