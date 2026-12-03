import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Building2, Search } from 'lucide-react';
import { api } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Pagination,
  Select,
  SkeletonCard,
} from '@/components/ui';
import SpotlightCard from '@/components/reactbits/SpotlightCard';

export function CompaniesPage() {
  const { resolvedTheme } = useTheme();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [year, setYear] = useState('all');
  const [visitingStatus, setVisitingStatus] = useState('all');
  const [packageFilter, setPackageFilter] = useState('all');
  const [sort, setSort] = useState('package_desc');

  const packageBounds =
    packageFilter === '15plus'
      ? { minPackage: 15 }
      : packageFilter === '10to15'
        ? { minPackage: 10, maxPackage: 15 }
        : packageFilter === 'under10'
          ? { maxPackage: 10 }
          : {};

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['companies', page, search, role, year, visitingStatus, packageFilter, sort],
    queryFn: async () => {
      const { data: res } = await api.get('/companies', {
        params: {
          page,
          limit: 9,
          search: search || undefined,
          role,
          year,
          visitingStatus,
          sort,
          ...packageBounds,
        },
      });
      return res.data;
    },
  });

  const companies = data?.items || [];
  const pagination = data?.pagination;
  const facets = data?.facets || { roles: [], years: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Companies & Placement Insights</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Explore past hiring trends, round structures, and frequently reported questions.
          </p>
        </div>
        <Link to="/analytics">
          <Button variant="outline">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            College Placement Analytics
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <Input
              aria-label="Search companies or roles"
              placeholder="Search company, role, or industry..."
              leftIcon={Search}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            aria-label="Filter by role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All roles' },
              ...facets.roles.map((r) => ({ value: r, label: r })),
            ]}
          />
          <Select
            aria-label="Filter by package range"
            value={packageFilter}
            onChange={(e) => {
              setPackageFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Any package' },
              { value: '15plus', label: '15+ LPA' },
              { value: '10to15', label: '10 – 15 LPA' },
              { value: 'under10', label: 'Under 10 LPA' },
            ]}
          />
          <Select
            aria-label="Filter by visiting status"
            value={visitingStatus}
            onChange={(e) => {
              setVisitingStatus(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
            ]}
          />
          <Select
            aria-label="Filter by year"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All years' },
              ...facets.years.map((y) => ({ value: String(y), label: String(y) })),
            ]}
          />
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Showing {companies.length} of {pagination?.total ?? 0} companies
        </p>
        <div className="w-48">
          <Select
            aria-label="Sort companies"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'package_desc', label: 'Package: High to Low' },
              { value: 'package_asc', label: 'Package: Low to High' },
              { value: 'name_asc', label: 'Name: A to Z' },
              { value: 'recent', label: 'Recently Updated' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : isError ? (
        <EmptyState
          title="Could not load companies"
          description="Please retry in a moment."
          actionLabel="Retry"
          onAction={() => refetch()}
        />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies match your filters"
          description="Try clearing a filter or searching another role."
          actionLabel="Reset filters"
          onAction={() => {
            setSearch('');
            setRole('all');
            setYear('all');
            setVisitingStatus('all');
            setPackageFilter('all');
            setPage(1);
          }}
        />
      ) : (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map((c) => (
              <Link key={c.id} to={`/companies/${c.id}`} className="block group">
                <SpotlightCard
                  theme={resolvedTheme}
                  className="rounded-2xl p-6 h-full transition-transform group-hover:-translate-y-0.5"
                >
                  <div className="flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="primary" className="uppercase">
                          {c.tier?.replace('_', ' ')}
                        </Badge>
                        <Badge variant={c.visitingStatus === 'active' ? 'success' : 'neutral'}>
                          {c.visitingStatus}
                        </Badge>
                        {c.isSample && <Badge variant="amber">Sample data</Badge>}
                      </div>
                      <h2 className="text-lg font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        {c.name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{c.industry}</p>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {(c.rolesOffered || []).slice(0, 3).map((r) => (
                          <span
                            key={r}
                            className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-extrabold text-base text-indigo-600 dark:text-indigo-400">
                          {c.averagePackageLpa} LPA
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {c.source} &bull; {new Date(c.lastUpdated).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                        Insights
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </SpotlightCard>
              </Link>
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
