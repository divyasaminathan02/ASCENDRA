import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/components/ui';
import { CollegeOverviewTab } from '@/components/admin/CollegeOverviewTab';
import { CollegeStudentsTab, CollegeAlumniTab } from '@/components/admin/CollegeStudentsAlumniTab';
import { CollegeReportsTab } from '@/components/admin/CollegeReportsAndSettingsTab';
import { SuperadminOverviewTab } from '@/components/superadmin/SuperadminOverviewAndReportsTab';
import { api } from '@/api/client';

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual('@/api/client');
  return {
    ...actual,
    api: {
      ...actual.api,
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
    },
  };
});

function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('ASCENDRA Phase 4 College Admin & Super Admin Dashboards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders CollegeOverviewTab with real DB statistics and recent audit activity', () => {
    renderWithProviders(
      <CollegeOverviewTab
        overview={{
          totalRegisteredStudents: 420,
          currentStudentsCount: 310,
          alumniCount: 110,
          incomingInterestedCount: 45,
          placementRecordsCount: 18,
          recruitingCompaniesCount: 14,
          totalStudentsPlaced: 265,
          pendingPlacementsCount: 3,
          pendingExperiencesCount: 2,
          upcomingAssessmentsCount: 4,
          recentActivity: [
            {
              id: 'a1',
              action: 'placement.record.create',
              resourceType: 'PlacementRecord',
              outcome: 'success',
              actorName: 'Dr. Nair',
              actorRole: 'admin',
              createdAt: '2026-04-01T10:00:00Z',
            },
          ],
        }}
        analytics={{
          registrationTrends: [{ month: '2026-03', students: 12, alumni: 4, total: 16 }],
          departmentDistribution: [{ department: 'Computer Science', count: 140 }],
          yearlyPlacements: [{ year: 2025, academicYear: '2024-2025', studentsPlaced: 265, companiesCount: 14 }],
          companyDistribution: [{ industry: 'Technology', count: 10 }],
          verificationBreakdown: [{ status: 'VERIFIED', count: 15 }],
        }}
        loadingOverview={false}
        resolvedTheme="light"
        onSwitchTab={() => {}}
      />
    );

    expect(screen.getByText('Total Registered')).toBeInTheDocument();
    expect(screen.getByText('420')).toBeInTheDocument();
    expect(screen.getByText('265')).toBeInTheDocument();
    expect(screen.getByText(/placement\.record\.create/i)).toBeInTheDocument();
  });

  it('fetches and renders single-college Student & Alumni management tables', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/admin/students') {
        return Promise.resolve({
          data: {
            data: {
              items: [
                {
                  id: 's1',
                  name: 'Ananya Verma',
                  email: 'ananya@college.edu',
                  department: 'Computer Science',
                  degree: 'B.Tech',
                  graduationYear: 2027,
                  readinessScore: 86,
                  isActive: true,
                },
              ],
              facets: {
                departments: ['Computer Science'],
                degrees: ['B.Tech'],
                admissionYears: [2023],
                graduationYears: [2027],
              },
              pagination: { page: 1, totalPages: 1, total: 1 },
            },
          },
        });
      }
      if (url === '/admin/alumni') {
        return Promise.resolve({
          data: {
            data: {
              items: [
                {
                  id: 'al1',
                  name: 'Rohan Menon',
                  email: 'rohan@alumni.edu',
                  department: 'Computer Science',
                  graduationYear: 2023,
                  currentCompany: 'Microsoft',
                  currentRole: 'SDE II',
                  isOpenToMentor: true,
                  alumniVerified: true,
                  experiencesCount: 2,
                },
              ],
              facets: { departments: ['Computer Science'], graduationYears: [2023] },
              pagination: { page: 1, totalPages: 1, total: 1 },
            },
          },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    renderWithProviders(
      <div>
        <CollegeStudentsTab />
        <CollegeAlumniTab />
      </div>
    );

    await waitFor(() => {
      expect(screen.getByText('Ananya Verma')).toBeInTheDocument();
      expect(screen.getByText('Rohan Menon')).toBeInTheDocument();
    });
    expect(screen.getByText(/Microsoft/)).toBeInTheDocument();
  });

  it('renders CollegeReportsTab report cards with CSV and XLSX export actions', () => {
    renderWithProviders(<CollegeReportsTab />);
    expect(screen.getByText('Student Registration Report')).toBeInTheDocument();
    expect(screen.getByText('Annual Placement Report')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /XLSX/i }).length).toBeGreaterThanOrEqual(8);
  });

  it('renders SuperadminOverviewTab with global analytics totals', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          totals: {
            usersCount: 950,
            incomingStudentsCount: 200,
            currentStudentsCount: 600,
            alumniCount: 150,
            collegesCount: 24,
            companiesCount: 80,
            totalPlacementRecords: 145,
            verifiedPlacementRecords: 120,
            pendingPlacementRecords: 12,
            experiencesCount: 64,
            assessmentsCount: 19,
            collegeAdminsCount: 18,
          },
          usersByRole: [{ role: 'student', count: 600 }],
          userRegistrationTrends: [{ month: '2026-03', count: 40 }],
          placementGrowthTrends: [{ year: 2025, records: 80, placed: 510 }],
          verificationActivity: [{ status: 'VERIFIED', count: 120 }],
          recentPosts: [],
        },
      },
    });

    renderWithProviders(<SuperadminOverviewTab />);

    await waitFor(() => {
      expect(screen.getByText('950')).toBeInTheDocument();
      expect(screen.getByText('80')).toBeInTheDocument();
      expect(screen.getByText('Global Companies')).toBeInTheDocument();
    });
  });
});
