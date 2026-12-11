import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  extractPlacementReportData,
  validateUploadedReportFile,
} from '../src/services/placementReportParser.service.js';
import {
  buildRevisionSnapshot,
  serializePlacementRecord,
} from '../src/services/placementIntelligence.service.js';

test('validateUploadedReportFile rejects corrupt PDF headers and unsupported extensions cleanly', () => {
  assert.throws(
    () =>
      validateUploadedReportFile({
        originalname: 'fake.pdf',
        buffer: Buffer.from('NOT-A-PDF-HEADER'),
      }),
    /Invalid PDF header/i
  );

  assert.throws(
    () =>
      validateUploadedReportFile({
        originalname: 'script.exe',
        buffer: Buffer.from('MZ'),
      }),
    /Unsupported file extension/i
  );
});

test('extractPlacementReportData parses CSV company & department rows without inventing missing counts', async () => {
  const csv = [
    'Company,Academic Year,Recruitment Type,Role,Max Package,Stipend,Students Selected,Offers Issued',
    'Infosys,2024-2025,On-Campus,Systems Engineer,9.5,,42,45',
    'Google,2024-2025,Internship,SWE Intern,,125000,6,',
  ].join('\n');

  const extracted = await extractPlacementReportData({
    buffer: Buffer.from(csv, 'utf8'),
    ext: '.csv',
    originalName: 'placement-2024-2025.csv',
    catalogCompanies: [
      { _id: '660000000000000000000101', name: 'Infosys', normalizedName: 'infosys', domain: 'infosys.com', aliases: [] },
      { _id: '660000000000000000000102', name: 'Google', normalizedName: 'google', domain: 'google.com', aliases: [] },
    ],
  });

  assert.equal(extracted.extractionStatus, 'extracted');
  assert.equal(extracted.detectedAcademicYear, '2024-2025');
  assert.equal(extracted.extractedCompanies.length, 2);

  const first = extracted.extractedCompanies[0];
  assert.equal(first.companyName, 'Infosys');
  assert.equal(first.matchedCompanyName, 'Infosys');
  assert.equal(first.maxPackageLpa, 9.5);
  assert.equal(first.studentsSelected, 42);
  assert.equal(first.offersIssued, 45);
  assert.equal(first.studentsPlaced, null); // Never assumed equal to offersIssued

  const intern = extracted.extractedCompanies[1];
  assert.equal(intern.recruitmentType, 'internship');
  assert.equal(intern.internshipStipendMonthly, 125000);
  assert.equal(intern.compensationType, 'monthly_stipend');
});

test('extractPlacementReportData parses genuine XLSX workbooks cleanly via ExcelJS', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Department Summary');
  ws.addRow(['Department', 'Eligible', 'Students Placed', 'Highest CTC', 'Average CTC']);
  ws.addRow(['Computer Science', 180, 171, 52.0, 21.4]);
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());

  const ext = validateUploadedReportFile({ originalname: 'dept-2025.xlsx', buffer });
  assert.equal(ext, '.xlsx');

  const extracted = await extractPlacementReportData({
    buffer,
    ext: '.xlsx',
    originalName: 'dept-2025.xlsx',
    academicYearHint: '2024-2025',
  });

  assert.equal(extracted.extractedDepartments.length, 1);
  assert.equal(extracted.extractedDepartments[0].department, 'Computer Science');
  assert.equal(extracted.extractedDepartments[0].studentsPlaced, 171);
  assert.equal(extracted.extractedDepartments[0].placementPercentage, 95);
});

test('serializePlacementRecord preserves revision history and keeps null counts null', () => {
  const serialized = serializePlacementRecord({
    _id: '660000000000000000000001',
    recruitmentYear: 2025,
    academicYear: '2024-2025',
    recruitmentType: 'internship',
    studentsSelected: 8,
    offersIssued: null,
    studentsPlaced: null,
    packageSummary: { compensationType: 'monthly_stipend', internshipStipend: 100000 },
    verificationStatus: 'VERIFIED',
    dataClassification: 'officially_verified',
    revisionHistory: [{ actorRole: 'superadmin', summary: 'Verified portal PDF', updatedAt: new Date() }],
  });

  assert.equal(serialized.studentsPlaced, null);
  assert.equal(serialized.offersIssued, null);
  assert.equal(serialized.packageSummary.internshipStipend, 100000);
  assert.equal(serialized.revisionHistory.length, 1);

  const snap = buildRevisionSnapshot(serialized);
  assert.equal(snap.studentsSelected, 8);
  assert.equal(snap.verificationStatus, 'VERIFIED');
});
