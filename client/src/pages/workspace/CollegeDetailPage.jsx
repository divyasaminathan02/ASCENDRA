import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  MapPin,
  MessageSquareText,
  Users,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { CompanyLogo } from '@/components/brand/CompanyLogo';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  SkeletonCard,
  Tabs,
  useToast,
} from '@/components/ui';

export function CollegeDetailPage() {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['college-detail', id],
    queryFn: async () => {
      const { data: res } = await api.get(`/colleges/${id}`);
      return res.data;
    },
  });

  const shortlistMutation = useMutation({
    mutationFn: () => api.post(`/colleges/${id}/shortlist`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['college-detail', id] });
      toast({
        title: res.data?.data?.shortlisted ? 'College shortlisted' : 'Removed from shortlist',
        type: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Could not shortlist', description: getApiErrorMessage(err), type: 'error' });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (isError || !data?.college) {
    return (
      <EmptyState
        title="College profile not available"
        description="This institution record could not be loaded."
      />
    );
  }

  const { college, departments = [], recruitingCompanies = [], placementRecords = [], alumniExperiences = [] } = data;
  const stats = college.placementStatsByYear || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          to="/colleges"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#D5C4A1] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to College Directory
        </Link>
        {isAuthenticated && (
          <Button
            size="sm"
            variant={college.isShortlisted ? 'amber' : 'outline'}
            onClick={() => shortlistMutation.mutate()}
          >
            <Bookmark className="h-4 w-4" />
            {college.isShortlisted ? 'Shortlisted' : 'Shortlist College'}
          </Button>
        )}
      </div>

      {/* Campus Architectural Header */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D5C4A1]/25 bg-[#171613] text-[#E9E1D3]">
        <img
          src={college.coverImageUrl || '/images/hero-campus.jpg'}
          alt={college.name}
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative z-10 p-6 sm:p-10 bg-gradient-to-r from-[#171613]/95 via-[#171613]/80 to-transparent space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="amber">{college.collegeType}</Badge>
            <Badge variant="neutral">{college.code}</Badge>
            {college.dataOrigin === 'demo_data' || college.isSample ? (
              <Badge variant="neutral">Demo Data</Badge>
            ) : college.dataOrigin === 'officially_verified' ? (
              <Badge variant="success">Officially Verified</Badge>
            ) : college.dataOrigin === 'community_contributed' ? (
              <Badge variant="warning">Community Contributed</Badge>
            ) : (
              <Badge variant="primary">Source Imported ({college.sourceName || 'Public Registry'})</Badge>
            )}
          </div>
          <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#E9E1D3]">
            {college.name}
          </h1>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#C8BCA8]">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#D5C4A1]" />
              {college.location || 'Not Available'}
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#D5C4A1]" />
              {college.communityCounts?.students || 0} Students • {college.communityCounts?.alumni || 0} Alumni
            </span>
            {college.website && (
              <a
                href={college.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-[#D5C4A1] hover:underline"
              >
                Official Website <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview & Admissions', icon: GraduationCap },
          { id: 'placements', label: `Placements (${placementRecords.length})`, icon: Building2 },
          { id: 'recruiters', label: `Recruiting Companies (${recruitingCompanies.length})`, icon: CheckCircle2 },
          { id: 'alumni', label: `Alumni Experiences (${alumniExperiences.length})`, icon: MessageSquareText },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>About & Programmes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              <p className="text-[#5A4D3E] dark:text-[#C8BCA8] leading-relaxed">
                {college.description || 'Not Available — College description has not been published yet.'}
              </p>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D] mb-2">
                  Degrees Offered
                </p>
                <div className="flex flex-wrap gap-2">
                  {college.degreesOffered?.length ? (
                    college.degreesOffered.map((d) => (
                      <Badge key={d} variant="primary">
                        {d}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-[#82715D]">Not Available</span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D] mb-2">
                  Academic Departments ({departments.length})
                </p>
                {departments.length === 0 ? (
                  <p className="text-xs text-[#82715D]">Not Available</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {departments.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-xl border border-[#82715D]/20 dark:border-[#D5C4A1]/15 p-3 bg-[#FFFDF8] dark:bg-[#171613]/60"
                      >
                        <p className="font-semibold text-sm">{d.name}</p>
                        <p className="text-xs text-[#82715D] mt-0.5">
                          {d.degree || 'Programme'} {d.code ? `• ${d.code}` : ''}{' '}
                          {d.seats != null ? `• ${d.seats} seats` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Admission & Institutional Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#EAE1D0]/50 dark:bg-[#302B25]/60 p-3">
                  <p className="text-[#82715D]">Established</p>
                  <p className="font-bold mt-0.5">{college.establishedYear || 'Not Available'}</p>
                </div>
                <div className="rounded-xl bg-[#EAE1D0]/50 dark:bg-[#302B25]/60 p-3">
                  <p className="text-[#82715D]">Accreditation</p>
                  <p className="font-bold mt-0.5">{college.accreditation || 'Not Available'}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D]">
                  Admission Overview
                </p>
                <p className="mt-1 text-[#5A4D3E] dark:text-[#C8BCA8]">
                  {college.admissionInfo?.overview || 'Not Available'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D]">
                  Entrance Examinations
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {college.admissionInfo?.entranceExams?.length ? (
                    college.admissionInfo.entranceExams.map((ex) => (
                      <Badge key={ex} variant="amber">
                        {ex}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-[#82715D]">Not Available</span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#82715D]">
                  Cutoff & Eligibility Notes
                </p>
                <p className="mt-1 text-xs text-[#5A4D3E] dark:text-[#A99B87]">
                  {college.admissionInfo?.eligibilityNotes ||
                    college.admissionInfo?.cutoffSummary ||
                    'Not Available'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'placements' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Historical Placement Statistics by Year</CardTitle>
            </CardHeader>
            <CardContent>
              {stats.length === 0 ? (
                <p className="text-sm text-[#82715D]">
                  Not Available — Yearly campus statistics have not been published yet.
                </p>
              ) : (
                <div className="grid sm:grid-cols-3 gap-4">
                  {stats.map((s) => (
                    <div
                      key={s.academicYear || s.year}
                      className="rounded-2xl border border-[#82715D]/20 dark:border-[#D5C4A1]/15 p-4 bg-[#FFFDF8] dark:bg-[#171613]/60 space-y-2"
                    >
                      <Badge variant="amber">{s.academicYear || s.year}</Badge>
                      <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                        <div>
                          <p className="text-[#82715D]">Highest CTC</p>
                          <p className="font-bold">
                            {s.highestPackageLpa != null ? `${s.highestPackageLpa} LPA` : 'Not Available'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#82715D]">Average CTC</p>
                          <p className="font-bold text-[#D5C4A1]">
                            {s.averagePackageLpa != null ? `${s.averagePackageLpa} LPA` : 'Not Available'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#82715D]">Median CTC</p>
                          <p className="font-bold">
                            {s.medianPackageLpa != null ? `${s.medianPackageLpa} LPA` : 'Not Available'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#82715D]">Offers / Placed</p>
                          <p className="font-bold">
                            {s.totalOffers ?? s.studentsPlaced ?? 'Not Available'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Company-Wise Verified Selection Records</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {placementRecords.length === 0 ? (
                <p className="text-sm text-[#82715D]">No verified company-wise selection records published yet.</p>
              ) : (
                placementRecords.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#82715D]/20 dark:border-[#D5C4A1]/15 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {r.company && (
                          <div className="h-10 w-10 rounded-xl bg-white p-1 flex items-center justify-center">
                            <CompanyLogo company={r.company} size={30} />
                          </div>
                        )}
                        <div>
                          <p className="font-bold">{r.company?.name || 'Company'}</p>
                          <p className="text-xs text-[#82715D]">
                            {r.academicYear || r.recruitmentYear} • Selected:{' '}
                            {r.studentsSelected ?? 'Not Available'}
                          </p>
                        </div>
                      </div>
                      <Badge variant="success">Verified Record</Badge>
                    </div>
                    {r.recruitmentRounds?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {r.recruitmentRounds.map((rd, i) => (
                          <Badge key={`${rd.roundName}-${i}`} variant="neutral">
                            {i + 1}. {rd.roundName}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'recruiters' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recruitingCompanies.length === 0 ? (
            <EmptyState title="No verified recruiters yet" description="Recruiting employers will appear once placement records are verified." />
          ) : (
            recruitingCompanies.map((rc) => (
              <Card key={rc.companyId}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                    <CompanyLogo company={rc} size={32} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{rc.name}</p>
                    <p className="text-xs text-[#82715D] truncate">{rc.category}</p>
                    <p className="text-[11px] text-[#D5C4A1] mt-0.5">
                      Latest year: {rc.latestYear} • Selected: {rc.totalSelected || 'Not Available'}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'alumni' && (
        <div className="grid md:grid-cols-2 gap-4">
          {alumniExperiences.length === 0 ? (
            <EmptyState
              title="No published alumni experiences yet"
              description="Approved interview experiences shared by students and alumni will show here."
            />
          ) : (
            alumniExperiences.map((exp) => (
              <Card key={exp.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={exp.isVerifiedAlumni ? 'success' : 'primary'}>
                      {exp.isVerifiedAlumni ? 'Verified Alumni' : 'Community Submission'}
                    </Badge>
                    <span className="text-xs text-[#82715D]">{exp.year}</span>
                  </div>
                  <div>
                    <h3 className="font-editorial text-lg font-semibold">{exp.companyName}</h3>
                    <p className="text-xs text-[#D5C4A1]">{exp.role}</p>
                  </div>
                  <p className="text-xs text-[#5A4D3E] dark:text-[#C8BCA8] leading-relaxed">
                    {exp.tips || 'Round questions and interview feedback contributed on ASCENDRA.'}
                  </p>
                  <p className="text-[11px] text-[#82715D]">
                    Shared by {exp.authorName}
                    {exp.authorCompany ? ` • ${exp.authorCompany}` : ''}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
