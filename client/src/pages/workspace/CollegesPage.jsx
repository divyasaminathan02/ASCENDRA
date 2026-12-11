import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Bookmark,
  Building2,
  GitCompare,
  GraduationCap,
  MapPin,
  Search,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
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
  useToast,
} from '@/components/ui';

const CAMPUS_IMAGES = [
  '/images/hero-campus.jpg',
  '/images/campus-library.jpg',
  '/images/graduation-ascent.jpg',
];

export function CollegesPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [degree, setDegree] = useState('all');
  const [department, setDepartment] = useState('all');
  const [location, setLocation] = useState('all');
  const [compareIds, setCompareIds] = useState([]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['colleges-directory', page, search, degree, department, location],
    queryFn: async () => {
      const { data: res } = await api.get('/colleges', {
        params: {
          page,
          limit: 9,
          search: search || undefined,
          degree,
          department,
          location,
        },
      });
      return res.data;
    },
  });

  const shortlistMutation = useMutation({
    mutationFn: (collegeId) => api.post(`/colleges/${collegeId}/shortlist`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['colleges-directory'] });
      toast({
        title: res.data?.data?.shortlisted
          ? 'Added to shortlisted colleges'
          : 'Removed from shortlist',
        type: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Could not update shortlist', description: getApiErrorMessage(err), type: 'error' });
    },
  });

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const colleges = data?.items || [];
  const pagination = data?.pagination;
  const facets = data?.facets || { degrees: [], departments: [], cities: [] };

  return (
    <div className="space-y-8">
      {/* Visual Editorial Header */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D5C4A1]/20 bg-[#171613] text-[#E9E1D3]">
        <img
          src="/images/campus-library.jpg"
          alt="University campus architecture"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative z-10 p-7 sm:p-10 flex flex-wrap items-end justify-between gap-6 bg-gradient-to-r from-[#171613]/95 via-[#171613]/75 to-transparent">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
              College Discovery Directory
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#E9E1D3]">
              Explore Colleges, Programmes & Verified Placement Histories
            </h1>
            <p className="text-sm text-[#C8BCA8]">
              Compare verified campus recruiting companies, department offerings, and real alumni
              stories before shortlisting your target institutions.
            </p>
          </div>
          {compareIds.length >= 2 && (
            <Button
              variant="amber"
              onClick={() => navigate(`/colleges/compare?ids=${compareIds.join(',')}`)}
            >
              <GitCompare className="h-4 w-4" />
              Compare ({compareIds.length}) Selected
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            placeholder="Search college name, code, or city..."
            leftIcon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            value={degree}
            onChange={(e) => {
              setDegree(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All degrees & programmes' },
              ...facets.degrees.map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All departments' },
              ...facets.departments.map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All locations' },
              ...facets.cities.map((c) => ({ value: c, label: c })),
            ]}
          />
        </CardContent>
      </Card>

      {/* Listing */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          title="Could not load colleges"
          description="Check your connection and retry loading the college directory."
          actionLabel="Retry"
          onAction={refetch}
        />
      ) : colleges.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No colleges match your filters"
          description="Try clearing your search or selecting another city/degree filter."
          actionLabel="Reset filters"
          onAction={() => {
            setSearch('');
            setDegree('all');
            setDepartment('all');
            setLocation('all');
          }}
        />
      ) : (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {colleges.map((c, idx) => {
              const isSelectedCompare = compareIds.includes(c.id);
              return (
                <Card key={c.id} className="overflow-hidden flex flex-col justify-between group">
                  <div>
                    <div className="relative h-44 bg-[#171613] overflow-hidden">
                      <img
                        src={c.coverImageUrl || CAMPUS_IMAGES[idx % CAMPUS_IMAGES.length]}
                        alt={`${c.name} campus`}
                        loading="lazy"
                        className="h-full w-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#211D19] via-transparent to-transparent" />
                      <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                        <Badge variant="amber">{c.collegeType || c.code}</Badge>
                        {c.dataOrigin === 'demo_data' || c.isSample ? (
                          <Badge variant="neutral">Demo Data</Badge>
                        ) : c.dataOrigin === 'officially_verified' ? (
                          <Badge variant="success">Officially Verified</Badge>
                        ) : c.dataOrigin === 'community_contributed' ? (
                          <Badge variant="warning">Community Contributed</Badge>
                        ) : (
                          <Badge variant="primary">Source Imported</Badge>
                        )}
                      </div>
                      {isAuthenticated && (
                        <button
                          type="button"
                          onClick={() => shortlistMutation.mutate(c.id)}
                          aria-label={c.isShortlisted ? 'Remove from shortlist' : 'Shortlist college'}
                          className={`absolute top-3 right-3 rounded-xl p-2 border backdrop-blur-md transition-colors ${
                            c.isShortlisted
                              ? 'bg-[#D5C4A1] text-[#171613] border-[#D5C4A1]'
                              : 'bg-[#171613]/70 text-[#E9E1D3] border-[#D5C4A1]/30 hover:bg-[#302B25]'
                          }`}
                        >
                          <Bookmark className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <CardContent className="p-5 space-y-3">
                      <div>
                        <h2 className="font-editorial text-xl font-semibold text-[#171613] dark:text-[#E9E1D3]">
                          {c.name}
                        </h2>
                        <p className="text-xs text-[#6C5D4B] dark:text-[#A99B87] flex items-center gap-1.5 mt-1">
                          <MapPin className="h-3.5 w-3.5 text-[#82715D] dark:text-[#D5C4A1]" />
                          {c.location || 'India'}
                        </p>
                      </div>

                      {c.degreesOffered?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {c.degreesOffered.slice(0, 3).map((d) => (
                            <Badge key={d} variant="neutral">
                              {d}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#82715D]/15 dark:border-[#D5C4A1]/10 text-xs">
                        <div>
                          <p className="text-[#82715D]">Recruiters</p>
                          <p className="font-bold mt-0.5 flex items-center gap-1">
                            <Building2 className="h-3 w-3 text-[#D5C4A1]" />
                            {c.recruitingCompaniesCount || 0}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#82715D]">Avg Package</p>
                          <p className="font-bold text-[#82715D] dark:text-[#D5C4A1] mt-0.5">
                            {c.latestPlacementStat?.averagePackageLpa != null
                              ? `${c.latestPlacementStat.averagePackageLpa} LPA`
                              : 'Not Available'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#82715D]">Alumni Stories</p>
                          <p className="font-bold mt-0.5">{c.alumniExperiencesCount || 0}</p>
                        </div>
                      </div>
                    </CardContent>
                  </div>

                  <div className="px-5 pb-5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(c.id)}
                      className={`text-xs font-semibold px-3 py-2 rounded-xl border transition-colors ${
                        isSelectedCompare
                          ? 'bg-[#D5C4A1]/25 border-[#D5C4A1] text-[#D5C4A1]'
                          : 'border-[#82715D]/30 text-[#82715D] hover:text-[#E9E1D3]'
                      }`}
                    >
                      {isSelectedCompare ? 'Selected to Compare' : '+ Compare'}
                    </button>
                    <Link to={`/colleges/${c.id}`}>
                      <Button size="sm" variant="primary">
                        View Profile <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
          <Pagination page={pagination?.page} totalPages={pagination?.totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
