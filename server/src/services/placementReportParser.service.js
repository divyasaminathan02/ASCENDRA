import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { Company, normalizeCompanyName } from '../models/index.js';
import { parseCsvText } from '../utils/csv.js';
import { Errors } from '../utils/AppError.js';

const EVIDENCE_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'placement-evidence');

export const EVIDENCE_ALLOWED_EXTENSIONS = new Set(['.pdf', '.xlsx', '.csv']);
const EVIDENCE_ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
]);

export const evidenceUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max for official placement reports
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!EVIDENCE_ALLOWED_EXTENSIONS.has(ext) && !EVIDENCE_ALLOWED_MIME.has(file.mimetype)) {
      return cb(
        Errors.badRequest(
          'Only PDF, XLSX, and CSV official placement report files are supported.',
          null,
          'INVALID_REPORT_TYPE'
        )
      );
    }
    return cb(null, true);
  },
});

export function validateUploadedReportFile(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw Errors.badRequest('Uploaded file is empty.');
  }
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!EVIDENCE_ALLOWED_EXTENSIONS.has(ext)) {
    throw Errors.badRequest('Unsupported file extension. Please upload a .pdf, .xlsx, or .csv file.');
  }
  if (ext === '.pdf') {
    if (file.buffer.length < 5 || Buffer.from(file.buffer).subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw Errors.badRequest('Invalid PDF header. Please upload a valid PDF report.');
    }
  } else if (ext === '.xlsx') {
    if (file.buffer.length < 4 || Buffer.from(file.buffer).subarray(0, 2).toString('ascii') !== 'PK') {
      throw Errors.badRequest('Invalid XLSX archive header. Please upload a valid Excel .xlsx report.');
    }
  }
  return ext;
}

export async function saveEvidenceDocumentFile(file, collegeId) {
  const ext = validateUploadedReportFile(file);
  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const safeCollegeFolder = String(collegeId || 'global').replace(/[^a-zA-Z0-9_-]/g, '');
  const targetDir = path.join(EVIDENCE_UPLOAD_ROOT, safeCollegeFolder);
  await fs.mkdir(targetDir, { recursive: true });

  const safeBase = path
    .basename(file.originalname || `report${ext}`, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const storedName = `${Date.now()}-${sha256.slice(0, 10)}-${safeBase}${ext}`;
  const absolutePath = path.join(targetDir, storedName);
  await fs.writeFile(absolutePath, file.buffer);

  return {
    originalFileName: file.originalname || storedName,
    fileExtension: ext,
    mimeType: file.mimetype || 'application/octet-stream',
    fileSizeBytes: file.size || file.buffer.length,
    fileStoragePath: path.relative(process.cwd(), absolutePath).replace(/\\/g, '/'),
    fileSha256: sha256,
  };
}

function parseOptionalNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const cleaned = String(raw).replace(/[₹$,%\s,]/g, '').replace(/lpa/gi, '').trim();
  if (!cleaned || /^n\/?a|not\s+available|-$/i.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function detectAcademicAndRecruitmentYear(text = '') {
  const ayMatch = String(text).match(/\b(20\d{2})\s*[-–/]\s*(20\d{2}|\d{2})\b/);
  if (ayMatch) {
    const startYear = Number(ayMatch[1]);
    const endRaw = ayMatch[2];
    const endYear = endRaw.length === 2 ? Number(`${String(startYear).slice(0, 2)}${endRaw}`) : Number(endRaw);
    if (endYear >= startYear && endYear <= startYear + 2) {
      return {
        detectedAcademicYear: `${startYear}-${endYear}`,
        detectedRecruitmentYear: endYear,
      };
    }
  }
  const yearMatch = String(text).match(/\b(202[0-9]|203[0-5])\b/);
  if (yearMatch) {
    const yr = Number(yearMatch[1]);
    return {
      detectedAcademicYear: `${yr - 1}-${yr}`,
      detectedRecruitmentYear: yr,
    };
  }
  return { detectedAcademicYear: '', detectedRecruitmentYear: null };
}

function normalizeHeaderKey(key = '') {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function pickField(rowObj, aliases = []) {
  for (const [k, v] of Object.entries(rowObj || {})) {
    const nk = normalizeHeaderKey(k);
    if (aliases.includes(nk) && v !== undefined && v !== null && String(v).trim() !== '') {
      return String(v).trim();
    }
  }
  return '';
}

function normalizeRecruitmentTypeInput(raw = '') {
  const val = String(raw || '').toLowerCase().trim();
  if (!val) return 'on_campus';
  if (/off[\s_-]?campus/.test(val)) return 'off_campus';
  if (/intern/.test(val)) return 'internship';
  if (/pool/.test(val)) return 'pool_campus';
  return 'on_campus';
}

async function loadCatalogCompanies(overrideList = null) {
  if (Array.isArray(overrideList)) return overrideList;
  if (mongoose.connection.readyState !== 1) return [];
  return Company.find({ isGlobalCatalog: true, isSample: { $ne: true } })
    .select('name normalizedName domain aliases primaryCategory')
    .lean();
}

async function parseRowsToStructuredCandidates(
  rawRows = [],
  fallbackYearMeta = {},
  catalogOverride = null
) {
  const catalogCompanies = await loadCatalogCompanies(catalogOverride);

  const byExactNorm = new Map();
  for (const c of catalogCompanies) {
    const norm = c.normalizedName || normalizeCompanyName(c.name);
    if (norm) byExactNorm.set(norm, c);
    byExactNorm.set(c.name.toLowerCase(), c);
    for (const a of c.aliases || []) {
      byExactNorm.set(a.toLowerCase(), c);
    }
  }

  const extractedCompanies = [];
  const extractedDepartments = [];

  for (const raw of rawRows) {
    const companyName = pickField(raw, [
      'company',
      'companyname',
      'employer',
      'recruiter',
      'organization',
      'firm',
    ]);
    const departmentName = pickField(raw, ['department', 'branch', 'stream', 'discipline']);

    if (companyName) {
      const lower = companyName.toLowerCase();
      const norm = normalizeCompanyName(companyName);
      const matched = byExactNorm.get(lower) || byExactNorm.get(norm) || null;

      const roleTitle = pickField(raw, ['role', 'jobrole', 'designation', 'profile', 'position']);
      const minPkg = parseOptionalNumber(
        pickField(raw, ['minctc', 'minpackage', 'minpackagelpa', 'minlpa'])
      );
      const maxPkg = parseOptionalNumber(
        pickField(raw, ['maxctc', 'maxpackage', 'maxpackagelpa', 'maxlpa', 'ctc', 'package', 'packagelpa', 'lpa'])
      );
      const stipend = parseOptionalNumber(
        pickField(raw, ['stipend', 'internshipstipend', 'monthlystipend'])
      );
      const recTypeRaw = pickField(raw, ['recruitmenttype', 'type', 'drivetype', 'mode']);
      const branchesRaw = pickField(raw, ['eligiblebranches', 'branches', 'eligibledepartments', 'departments', 'branch', 'department']);
      const yearRaw = pickField(raw, ['year', 'recruitmentyear', 'batch']);
      const ayRaw = pickField(raw, ['academicyear', 'session']);
      const ayFromRow = detectAcademicAndRecruitmentYear(ayRaw || yearRaw);

      extractedCompanies.push({
        companyName,
        matchedCompanyId: matched?._id?.toString() || null,
        matchedCompanyName: matched?.name || null,
        matchedDomain: matched?.domain || '',
        recruitmentYear:
          parseOptionalNumber(yearRaw) ||
          ayFromRow.detectedRecruitmentYear ||
          fallbackYearMeta.detectedRecruitmentYear ||
          null,
        academicYear:
          ayRaw ||
          ayFromRow.detectedAcademicYear ||
          fallbackYearMeta.detectedAcademicYear ||
          '',
        recruitmentType: normalizeRecruitmentTypeInput(recTypeRaw),
        roleTitle,
        department: departmentName,
        eligibleBranches: branchesRaw
          ? branchesRaw
              .split(/[,;|/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        studentsEligible: parseOptionalNumber(pickField(raw, ['eligible', 'studentseligible'])),
        studentsAppeared: parseOptionalNumber(pickField(raw, ['appeared', 'studentsappeared'])),
        studentsSelected: parseOptionalNumber(
          pickField(raw, ['selected', 'studentsselected', 'selections'])
        ),
        offersIssued: parseOptionalNumber(pickField(raw, ['offers', 'offersissued', 'totaloffers'])),
        studentsPlaced: parseOptionalNumber(pickField(raw, ['placed', 'studentsplaced'])),
        minCgpa: parseOptionalNumber(pickField(raw, ['mincgpa', 'cgpa'])),
        minPackageLpa: minPkg,
        maxPackageLpa: maxPkg,
        internshipStipendMonthly: stipend,
        compensationType:
          stipend != null && maxPkg == null && minPkg == null
            ? 'monthly_stipend'
            : minPkg != null || maxPkg != null
              ? 'annual_ctc'
              : 'unspecified',
      });
    } else if (departmentName) {
      const eligibleStudents = parseOptionalNumber(pickField(raw, ['eligible', 'eligiblestudents', 'studentseligible', 'totalstudents']));
      const studentsPlaced = parseOptionalNumber(pickField(raw, ['placed', 'studentsplaced', 'placedstudents']));
      const totalOffers = parseOptionalNumber(pickField(raw, ['offers', 'totaloffers', 'offersissued']));
      const highestPackageLpa = parseOptionalNumber(pickField(raw, ['highestctc', 'highestpackage', 'highestlpa', 'maxctc']));
      const averagePackageLpa = parseOptionalNumber(pickField(raw, ['averagectc', 'avgctc', 'averagepackage', 'avgpackage', 'averagelpa']));
      const medianPackageLpa = parseOptionalNumber(pickField(raw, ['medianctc', 'medianpackage', 'medianlpa']));
      const pctRaw = parseOptionalNumber(pickField(raw, ['placementpercentage', 'placedpercentage', 'percentage']));
      const placementPercentage =
        pctRaw ??
        (studentsPlaced != null && eligibleStudents > 0
          ? Number(((studentsPlaced / eligibleStudents) * 100).toFixed(1))
          : null);

      extractedDepartments.push({
        department: departmentName,
        degree: pickField(raw, ['degree', 'programme', 'program']),
        eligibleStudents,
        studentsPlaced,
        totalOffers,
        placementPercentage,
        highestPackageLpa,
        averagePackageLpa,
        medianPackageLpa,
        recruitingCompaniesCount: parseOptionalNumber(pickField(raw, ['companies', 'recruitingcompanies', 'companiescount'])),
      });
    }
  }

  return { extractedCompanies, extractedDepartments };
}

async function extractXlsxRows(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const rows = [];
  const textLines = [];

  workbook.eachSheet((worksheet) => {
    let headers = [];
    worksheet.eachRow((row, rowNumber) => {
      const values = row.values
        .slice(1)
        .map((cell) => {
          if (cell && typeof cell === 'object' && 'text' in cell) return String(cell.text).trim();
          if (cell && typeof cell === 'object' && 'result' in cell) return String(cell.result ?? '').trim();
          return cell === null || cell === undefined ? '' : String(cell).trim();
        });

      textLines.push(values.filter(Boolean).join(' | '));
      if (rowNumber === 1 || headers.length === 0) {
        const nonEmptyCount = values.filter(Boolean).length;
        if (nonEmptyCount >= 2) {
          headers = values;
        }
        return;
      }
      const obj = {};
      let hasData = false;
      headers.forEach((h, idx) => {
        if (!h) return;
        const val = values[idx] ?? '';
        if (val !== '') hasData = true;
        obj[h] = val;
      });
      if (hasData) rows.push(obj);
    });
  });

  return { rows, textPreview: textLines.join('\n').slice(0, 12000) };
}

async function extractPdfStructured(buffer, fallbackYearMeta, catalogOverride = null) {
  const data = await pdfParse(new Uint8Array(buffer));
  const rawText = String(data.text || '').trim();
  const yearMeta = detectAcademicAndRecruitmentYear(rawText);
  const effectiveYear = {
    detectedAcademicYear: yearMeta.detectedAcademicYear || fallbackYearMeta.detectedAcademicYear || '',
    detectedRecruitmentYear:
      yearMeta.detectedRecruitmentYear || fallbackYearMeta.detectedRecruitmentYear || null,
  };

  const catalogCompanies = await loadCatalogCompanies(catalogOverride);

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const matchedMap = new Map();
  const ctcRx = /(\d+(?:\.\d+)?)\s*(?:LPA|lakhs?\s*(?:per\s*annum|p\.?a\.?))/i;

  for (const company of catalogCompanies) {
    if (!company.name || company.name.length < 3) continue;
    const escaped = company.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(`\\b${escaped}\\b`, 'i');
    const hitLine = lines.find((line) => rx.test(line));
    if (hitLine && !matchedMap.has(company._id.toString())) {
      const ctcMatch = hitLine.match(ctcRx);
      matchedMap.set(company._id.toString(), {
        companyName: company.name,
        matchedCompanyId: company._id.toString(),
        matchedCompanyName: company.name,
        matchedDomain: company.domain || '',
        recruitmentYear: effectiveYear.detectedRecruitmentYear,
        academicYear: effectiveYear.detectedAcademicYear,
        recruitmentType: /intern/i.test(hitLine) ? 'internship' : 'on_campus',
        roleTitle: '',
        department: '',
        eligibleBranches: [],
        studentsEligible: null,
        studentsAppeared: null,
        studentsSelected: null,
        offersIssued: null,
        studentsPlaced: null,
        minCgpa: null,
        minPackageLpa: null,
        maxPackageLpa: ctcMatch ? Number(ctcMatch[1]) : null,
        internshipStipendMonthly: null,
        compensationType: ctcMatch ? 'annual_ctc' : 'unspecified',
      });
    }
  }

  return {
    textPreview: rawText.slice(0, 12000),
    yearMeta: effectiveYear,
    extractedCompanies: Array.from(matchedMap.values()),
    extractedDepartments: [],
  };
}

export async function extractPlacementReportData({
  buffer,
  ext,
  originalName = '',
  academicYearHint = '',
  catalogCompanies = null,
}) {
  const warnings = [];
  const hintYearMeta = detectAcademicAndRecruitmentYear(`${academicYearHint} ${originalName}`);

  if (ext === '.csv') {
    const csvText = buffer.toString('utf8');
    const { rows } = parseCsvText(csvText);
    const rawRows = rows.map((r) => r.raw);
    const yearMeta = detectAcademicAndRecruitmentYear(`${academicYearHint} ${originalName} ${csvText.slice(0, 400)}`);
    const effectiveMeta = {
      detectedAcademicYear: yearMeta.detectedAcademicYear || hintYearMeta.detectedAcademicYear || '',
      detectedRecruitmentYear:
        yearMeta.detectedRecruitmentYear || hintYearMeta.detectedRecruitmentYear || null,
    };
    const { extractedCompanies, extractedDepartments } = await parseRowsToStructuredCandidates(
      rawRows,
      effectiveMeta,
      catalogCompanies
    );
    if (extractedCompanies.length === 0 && extractedDepartments.length === 0) {
      warnings.push('No Company or Department columns recognized in CSV headers.');
    }
    return {
      extractionStatus: 'extracted',
      extractedTextPreview: csvText.slice(0, 12000),
      detectedAcademicYear: effectiveMeta.detectedAcademicYear,
      detectedRecruitmentYear: effectiveMeta.detectedRecruitmentYear,
      extractedCompanies,
      extractedDepartments,
      extractionWarnings: warnings,
    };
  }

  if (ext === '.xlsx') {
    const { rows, textPreview } = await extractXlsxRows(buffer);
    const yearMeta = detectAcademicAndRecruitmentYear(`${academicYearHint} ${originalName} ${textPreview.slice(0, 400)}`);
    const effectiveMeta = {
      detectedAcademicYear: yearMeta.detectedAcademicYear || hintYearMeta.detectedAcademicYear || '',
      detectedRecruitmentYear:
        yearMeta.detectedRecruitmentYear || hintYearMeta.detectedRecruitmentYear || null,
    };
    const { extractedCompanies, extractedDepartments } = await parseRowsToStructuredCandidates(
      rows,
      effectiveMeta,
      catalogCompanies
    );
    if (extractedCompanies.length === 0 && extractedDepartments.length === 0) {
      warnings.push('No Company or Department headers detected in XLSX sheets.');
    }
    return {
      extractionStatus: 'extracted',
      extractedTextPreview: textPreview,
      detectedAcademicYear: effectiveMeta.detectedAcademicYear,
      detectedRecruitmentYear: effectiveMeta.detectedRecruitmentYear,
      extractedCompanies,
      extractedDepartments,
      extractionWarnings: warnings,
    };
  }

  if (ext === '.pdf') {
    const { textPreview, yearMeta, extractedCompanies, extractedDepartments } =
      await extractPdfStructured(buffer, hintYearMeta, catalogCompanies);
    if (!textPreview) {
      warnings.push('No selectable text found in PDF (file may be scanned images).');
    }
    if (extractedCompanies.length === 0) {
      warnings.push('No matching global company names matched deterministically in PDF text.');
    }
    return {
      extractionStatus: textPreview ? 'extracted' : 'failed',
      extractedTextPreview: textPreview,
      detectedAcademicYear: yearMeta.detectedAcademicYear,
      detectedRecruitmentYear: yearMeta.detectedRecruitmentYear,
      extractedCompanies,
      extractedDepartments,
      extractionWarnings: warnings,
    };
  }

  throw Errors.badRequest('Unsupported report format.');
}
