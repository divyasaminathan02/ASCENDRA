import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Building2, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import { api } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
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
  const [category, setCategory] = useState('all');
  const [year, setYear] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState('all');
  const [sort, setSort] = useState('colleges_desc');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['companies', page, search, category, year, verifiedOnly, sort],
    queryFn: async () => {
      const { data: res } = await api.get('/companies', {
        params: {
          page,
          limit: 12,
          search: search || undefined,
          category,
          year,
          hasVerifiedRecords: verifiedOnly === 'verified' ? 'true' : undefined,
          sort,
        },
      });
      return res.data;
    },
  });

  const companies = data?.items || [];
  const pagination = data?.pagination;
  const summary = data?.summary || {};
  const facets = data?.facets || { categories: [], roles: [], years: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Company Intelligence Directory
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Explore real-world employers across 12 industries alongside college-wise verified
            recruitment records and official sources.
          </p>
        </div>
        <Link to="/analytics">
          <Button variant="outline">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            College Placement Analytics
          </Button>
        </Link>
      </div>

      {summary.totalCatalogCompanies > 0 && (
        <div className="grid sm:grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Companies in Directory</p>
                <p className="text-xl font-extrabold mt-0.5">{summary.totalCatalogCompanies}</p>
              </div>
              <Building2 className="h-5 w-5 text-indigo-500" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">With Verified College Records</p>
                <p className="text-xl font-extrabold mt-0.5">
                  {summary.companiesWithVerifiedRecords ?? 0}
                </p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Verified Participating Colleges</p>
                <p className="text-xl font-extrabold mt-0.5">
                  {summary.verifiedCollegesTotal ?? 0}
                </p>
              </div>
              <Badge variant="success">Official Sources</Badge>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <Input
              aria-label="Search companies by name, alias, or domain"
              placeholder="Search company (e.g. Google, TCS, Razorpay)..."
              leftIcon={Search}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="lg:col-span-2">
            <Select
              aria-label="Filter by industry category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Industries' },
                ...(facets.industries || []).map((ind) => ({ value: ind, label: ind })),
                ...(facets.categories || [])
                  .filter((cat) => !(facets.industries || []).includes(cat))
                  .map((cat) => ({ value: cat, label: `Catalog: ${cat}` })),
              ]}
            />
          </div>
          <Select
            aria-label="Filter by recruitment record availability"
            value={verifiedOnly}
            onChange={(e) => {
              setVerifiedOnly(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Companies' },
              { value: 'verified', label: 'Verified College Records Only' },
            ]}
          />
          <Select
            aria-label="Filter by recruitment year"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Recruitment Years' },
              ...(facets.years || []).map((y) => ({ value: String(y), label: String(y) })),
            ]}
          />
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Showing {companies.length} of {pagination?.total ?? 0} companies
        </p>
        <div className="w-56">
          <Select
            aria-label="Sort companies"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'colleges_desc', label: 'Most Verified Colleges' },
              { value: 'name_asc', label: 'Alphabetical: A to Z' },
              { value: 'name_desc', label: 'Alphabetical: Z to A' },
              { value: 'recent', label: 'Recently Verified' },
              { value: 'package_desc', label: 'Package: High to Low' },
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
          title="Could not load company directory"
          description="Please retry in a moment."
          actionLabel="Retry"
          onAction={() => refetch()}
        />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies match your filters"
          description="Try clearing your search or selecting another industry category."
          actionLabel="Reset filters"
          onAction={() => {
            setSearch('');
            setCategory('all');
            setYear('all');
            setVerifiedOnly('all');
            setPage(1);
          }}
        />
      ) : (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map((c) => {
              const verifiedCount = c.verifiedCollegesCount ?? 0;
              const yearsText =
                (c.availableYears || []).length > 0 ? c.availableYears.join(', ') : 'Not published yet';

              return (
                <Link
                  key={c.id}
                  to={`/companies/${c.slug || c.id}`}
                  className="block group focus-visible:outline-none"
                >
                  <SpotlightCard
                    theme={resolvedTheme}
                    className="rounded-2xl p-5 h-full transition-transform group-hover:-translate-y-0.5"
                  >
                    <div className="flex flex-col justify-between h-full space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <CompanyLogo company={c} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h2 className="text-base font-bold truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                                {c.name}
                              </h2>
                              {c.dataClassification === 'officially_verified' ||
                              c.verificationStatus === 'VERIFIED' ? (
                                <Badge variant="success">Officially Verified</Badge>
                              ) : c.dataClassification === 'source_imported' ? (
                                <Badge variant="primary">Source Imported</Badge>
                              ) : c.dataClassification === 'admin_added' ? (
                                <Badge variant="neutral">Admin Added</Badge>
                              ) : c.isSample ? (
                                <Badge variant="amber">Demo Data</Badge>
                              ) : null}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {c.primaryCategory || c.industry}
                              {c.headquarters ? ` • ${c.headquarters}` : ''}
                            </p>
                          </div>
                        </div>

                        {(c.shortDescription || c.description) && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {c.shortDescription || c.description}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={verifiedCount > 0 ? 'success' : 'neutral'}>
                            {verifiedCount > 0
                              ? `${verifiedCount} ${verifiedCount === 1 ? 'college' : 'colleges'} verified`
                              : '0 verified college records'}
                          </Badge>
                          {(c.categories || []).slice(1, 2).map((extraCat) => (
                            <Badge key={extraCat} variant="neutral">
                              {extraCat}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                          <span>Years: {yearsText}</span>
                          {c.website && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                window.open(c.website, '_blank', 'noopener,noreferrer');
                              }}
                              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium"
                              title={`Visit ${c.name} official website`}
                            >
                              Website
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-slate-400 truncate">
                            {c.domain || c.source}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                            Company Profile
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </SpotlightCard>
                </Link>
              );
            })}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
          {import.meta.env.VITE_LOGO_DEV_TOKEN && (
            <p className="text-[11px] text-slate-400 text-center pt-1">
              <a
                href="https://logo.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-slate-600 dark:hover:text-slate-200"
              >
                Logos provided by Logo.dev
              </a>
            </p>
          )}
        </>
      )}
    </div>
  );
}
