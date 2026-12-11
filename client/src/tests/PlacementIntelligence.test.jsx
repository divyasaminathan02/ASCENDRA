import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
import { CollegePlacementIntelligence } from '@/components/placements/CollegePlacementIntelligence';
import { api } from '@/api/client';

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual('@/api/client');
  return {
    ...actual,
    api: {
      ...actual.api,
      get: vi.fn(),
    },
  };
});

function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ASCENDRA Phase 3 Placement Intelligence & Logo.dev UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses configured VITE_LOGO_DEV_TOKEN for genuine company domains and falls back cleanly on image error', () => {
    const token = import.meta.env.VITE_LOGO_DEV_TOKEN;
    renderWithProviders(
      <CompanyLogo company={{ name: 'Infosys', slug: 'infosys', domain: 'infosys.com' }} size="md" />
    );

    const img = screen.getByAltText('Infosys official logo');
    if (token) {
      expect(img.getAttribute('src')).toContain('https://img.logo.dev/infosys.com');
      expect(img.getAttribute('src')).toContain(`token=${encodeURIComponent(token)}`);
    } else {
      expect(img.getAttribute('src')).toContain('gstatic.com');
    }

    // Trigger image errors across fallback candidates until monogram initials appear
    for (let i = 0; i < 6; i += 1) {
      const currentImg = screen.queryByAltText('Infosys official logo');
      if (!currentImg) break;
      fireEvent.error(currentImg);
    }
    expect(screen.getByText('IN')).toBeInTheDocument();
  });

  it('renders single-year scoped college placement intelligence, Not Available gaps, and clickable company navigation', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          college: { id: 'col-1', name: 'IIT Bombay', code: 'IITB' },
          isDemoExcluded: false,
          availableYears: [{ year: 2025, academicYear: '2024-2025', recordsCount: 1 }],
          selectedYear: 2025,
          overview: {
            recruitmentYear: 2025,
            academicYear: '2024-2025',
            totalStudentsPlaced: 1422,
            totalOffers: 1650,
            totalCompaniesRecruited: 417,
            highestPackageLpa: null,
            averagePackageLpa: 23.5,
            medianPackageLpa: 19.6,
            placementPercentage: null,
            sourceUrl: 'https://campus.placements.iitb.ac.in/',
          },
          departmentStats: [
            {
              department: 'Computer Science',
              eligibleStudents: null,
              studentsPlaced: null,
              placementPercentage: null,
              recruitingCompaniesCount: 12,
              highestPackageLpa: 38.7,
              averagePackageLpa: 34.1,
            },
          ],
          companyRecords: [
            {
              id: 'rec-1',
              recruitmentYear: 2025,
              academicYear: '2024-2025',
              recruitmentType: 'on_campus',
              department: 'CSE',
              eligibleBranches: ['CSE'],
              studentsSelected: null,
              studentsPlaced: null,
              offersIssued: null,
              roles: [{ title: 'Software Engineer' }],
              packageSummary: { compensationType: 'annual_ctc', minCtc: 38.7, maxCtc: 38.7, unitLabel: 'LPA' },
              dataClassification: 'officially_verified',
              verificationStatus: 'VERIFIED',
              company: { id: 'comp-1', name: 'Google', slug: 'google', domain: 'google.com' },
            },
          ],
          companyRecordsTotal: 1,
          trends: { hasSufficientDepartmentData: false, hasSufficientCompanyData: false, hasSufficientYearlyData: false },
        },
      },
    });

    renderWithProviders(<CollegePlacementIntelligence collegeId="col-1" />);

    expect(await screen.findByText('Placement Overview (2024-2025)')).toBeInTheDocument();
    expect(screen.getByText('1,422')).toBeInTheDocument();
    expect(screen.getByText('₹23.5 LPA')).toBeInTheDocument();
    expect(screen.getAllByText('Not Available').length).toBeGreaterThanOrEqual(2);

    const googleLink = screen.getByRole('link', { name: /Google/i });
    expect(googleLink).toHaveAttribute('href', '/companies/google');
  });

  it('excludes demo colleges from genuine placement statistics', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          college: { id: 'demo-1', name: 'SAMPLE Institute', isDemoExcluded: true },
          isDemoExcluded: true,
          availableYears: [],
          companyRecords: [],
          departmentStats: [],
        },
      },
    });

    renderWithProviders(<CollegePlacementIntelligence collegeId="demo-1" />);
    expect(await screen.findByText(/Demo Data Excluded from Placement Intelligence/i)).toBeInTheDocument();
  });
});
