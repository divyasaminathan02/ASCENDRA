import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, GitCompare } from 'lucide-react';
import { api } from '@/api/client';
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, Select } from '@/components/ui';

export function CollegeComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialIds = (searchParams.get('ids') || '').split(',').filter(Boolean);
  const [firstId, setFirstId] = useState(initialIds[0] || '');
  const [secondId, setSecondId] = useState(initialIds[1] || '');

  const { data: allColleges = [] } = useQuery({
    queryKey: ['public-colleges'],
    queryFn: async () => {
      const { data } = await api.get('/auth/colleges');
      return data.data;
    },
  });

  const activeIds = [firstId, secondId].filter(Boolean);
  const { data: compared = [], isLoading } = useQuery({
    queryKey: ['colleges-compare', activeIds.join(',')],
    queryFn: async () => {
      const { data } = await api.get('/colleges/compare', {
        params: { ids: activeIds.join(',') },
      });
      return data.data.items;
    },
    enabled: activeIds.length >= 2,
  });

  const updateSelection = (idx, value) => {
    const next = idx === 1 ? [value, secondId] : [firstId, value];
    if (idx === 1) setFirstId(value);
    else setSecondId(value);
    const valid = next.filter(Boolean);
    if (valid.length) setSearchParams({ ids: valid.join(',') });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <Link
            to="/colleges"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#D5C4A1] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Colleges
          </Link>
          <h1 className="font-editorial text-3xl font-semibold mt-1">Compare Universities</h1>
          <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
            Evaluate real verified placement records, departments, and alumni stories side by side.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-5 grid sm:grid-cols-2 gap-4">
          <Select
            label="First College"
            placeholder="Select first college"
            value={firstId}
            onChange={(e) => updateSelection(1, e.target.value)}
            options={allColleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
          />
          <Select
            label="Second College"
            placeholder="Select second college"
            value={secondId}
            onChange={(e) => updateSelection(2, e.target.value)}
            options={allColleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
          />
        </CardContent>
      </Card>

      {activeIds.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="Select two colleges to compare"
          description="Pick any two universities above to inspect verified placement data side by side."
        />
      ) : isLoading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-[#82715D]">Loading comparison...</CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {compared.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="amber">{c.collegeType || c.code}</Badge>
                  <span className="text-xs text-[#82715D]">{c.location || 'Not Available'}</span>
                </div>
                <CardTitle className="mt-2">{c.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#EAE1D0]/40 dark:bg-[#302B25]/60 p-3">
                    <p className="text-[#82715D]">Recruiting Companies</p>
                    <p className="font-bold text-base mt-0.5">{c.recruitingCompaniesCount || 0}</p>
                  </div>
                  <div className="rounded-xl bg-[#EAE1D0]/40 dark:bg-[#302B25]/60 p-3">
                    <p className="text-[#82715D]">Verified Records</p>
                    <p className="font-bold text-base mt-0.5">{c.verifiedRecordsCount || 0}</p>
                  </div>
                  <div className="rounded-xl bg-[#EAE1D0]/40 dark:bg-[#302B25]/60 p-3">
                    <p className="text-[#82715D]">Latest Average CTC</p>
                    <p className="font-bold text-[#D5C4A1] text-base mt-0.5">
                      {c.latestPlacementStat?.averagePackageLpa != null
                        ? `${c.latestPlacementStat.averagePackageLpa} LPA`
                        : 'Not Available'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#EAE1D0]/40 dark:bg-[#302B25]/60 p-3">
                    <p className="text-[#82715D]">Latest Highest CTC</p>
                    <p className="font-bold text-base mt-0.5">
                      {c.latestPlacementStat?.highestPackageLpa != null
                        ? `${c.latestPlacementStat.highestPackageLpa} LPA`
                        : 'Not Available'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D] mb-1.5">
                    Degrees & Departments ({c.departmentsCount || 0})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {c.degreesOffered?.length ? (
                      c.degreesOffered.map((d) => (
                        <Badge key={d} variant="neutral">
                          {d}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-[#82715D]">Not Available</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D] mb-1.5">
                    Top Documented Recruiters
                  </p>
                  <p className="text-xs text-[#5A4D3E] dark:text-[#C8BCA8]">
                    {c.topRecruitingCompanies?.length
                      ? c.topRecruitingCompanies.join(' • ')
                      : 'Not Available'}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
