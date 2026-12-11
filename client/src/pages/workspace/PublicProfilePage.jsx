import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Code2,
  ExternalLink,
  GraduationCap,
  MapPin,
  UserPlus,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, SkeletonCard, useToast } from '@/components/ui';

export function PublicProfilePage() {
  const { id } = useParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['member-profile', id],
    queryFn: async () => {
      const { data: res } = await api.get(`/profile/member/${id}`);
      return res.data;
    },
  });

  const connectMutation = useMutation({
    mutationFn: () =>
      api.post('/community/connections', {
        recipientId: id,
        isMentorshipRequest: Boolean(data?.profile?.isOpenToMentor),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['member-profile', id] });
      toast({ title: 'Connection request sent', type: 'success' });
    },
    onError: (err) => toast({ title: 'Request failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  if (isLoading) return <SkeletonCard />;
  if (isError || !data?.profile) {
    return (
      <EmptyState
        title="Profile restricted or unavailable"
        description={getApiErrorMessage(error)}
      />
    );
  }

  const { profile, connectionStatus, posts = [] } = data;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <Link
        to="/community"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#D5C4A1] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Student Community
      </Link>

      {/* LinkedIn-style Profile Cover & Header */}
      <Card className="overflow-hidden">
        <div className="h-40 bg-[#171613] relative">
          <img
            src={profile.coverImageUrl || '/images/graduation-ascent.jpg'}
            alt="Profile cover"
            className="h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#211D19] via-transparent to-transparent" />
        </div>
        <CardContent className="p-6 -mt-12 relative z-10 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="h-24 w-24 rounded-2xl border-4 border-[#211D19] bg-[#302B25] flex items-center justify-center text-3xl font-editorial font-bold text-[#D5C4A1] overflow-hidden shadow-xl">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt={profile.name} className="h-full w-full object-cover" />
                ) : (
                  profile.name?.[0]?.toUpperCase()
                )}
              </div>
              <div className="pb-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold">{profile.name}</h1>
                  <Badge variant="amber">{profile.userCategory?.replace('_', ' ')}</Badge>
                  {profile.isOpenToMentor && <Badge variant="success">Open to Mentor</Badge>}
                </div>
                <p className="text-sm text-[#D5C4A1] mt-0.5">{profile.headline}</p>
                <p className="text-xs text-[#82715D] flex items-center gap-3 mt-1">
                  {profile.college?.name && <span>{profile.college.name}</span>}
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {profile.location}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {connectionStatus === 'none' && (
              <Button onClick={() => connectMutation.mutate()} loading={connectMutation.isPending}>
                <UserPlus className="h-4 w-4" /> Connect
              </Button>
            )}
            {connectionStatus === 'pending' && <Badge variant="neutral">Request Pending</Badge>}
            {connectionStatus === 'accepted' && <Badge variant="success">Connected</Badge>}
          </div>

          {profile.bio && (
            <p className="text-sm text-[#5A4D3E] dark:text-[#C8BCA8] leading-relaxed pt-2">
              {profile.bio}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#D5C4A1]" /> Education
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {profile.education?.length ? (
                profile.education.map((edu, idx) => (
                  <div key={idx} className="border-l-2 border-[#D5C4A1]/40 pl-3">
                    <p className="font-bold">{edu.collegeName}</p>
                    <p className="text-xs text-[#82715D]">
                      {edu.degree} {edu.department ? `• ${edu.department}` : ''}{' '}
                      {edu.startYear || edu.endYear ? `(${edu.startYear || ''}–${edu.endYear || ''})` : ''}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#82715D]">
                  {profile.college?.name || 'Exploring Universities'} • {profile.degree || profile.interestedDegree}
                </p>
              )}
            </CardContent>
          </Card>

          {profile.internships?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-[#D5C4A1]" /> Internships & Experience
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {profile.internships.map((intern, idx) => (
                  <div key={idx} className="border-l-2 border-[#D5C4A1]/40 pl-3 space-y-1">
                    <p className="font-bold">
                      {intern.role} — {intern.company}
                    </p>
                    <p className="text-xs text-[#82715D]">{intern.duration}</p>
                    <p className="text-xs text-[#5A4D3E] dark:text-[#C8BCA8]">{intern.description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {profile.projects?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[#D5C4A1]" /> Projects
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {profile.projects.map((proj, idx) => (
                  <div key={idx} className="rounded-xl border border-[#D5C4A1]/15 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold">{proj.title}</p>
                      {proj.url && (
                        <a href={proj.url} target="_blank" rel="noreferrer" className="text-xs text-[#D5C4A1]">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-[#5A4D3E] dark:text-[#C8BCA8]">{proj.description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Skills & Certifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {profile.skills?.length ? (
                  profile.skills.map((s) => (
                    <Badge key={s} variant="primary">
                      {s}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[#82715D]">No skills listed yet.</span>
                )}
              </div>
              {profile.certifications?.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#D5C4A1]/15">
                  {profile.certifications.map((cert, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <Award className="h-4 w-4 text-[#D5C4A1] shrink-0" />
                      <span>
                        <strong>{cert.name}</strong> {cert.issuer ? `• ${cert.issuer}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity ({posts.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {posts.length === 0 ? (
                <p className="text-xs text-[#82715D]">No public posts yet.</p>
              ) : (
                posts.map((p) => (
                  <div key={p.id} className="rounded-xl border border-[#D5C4A1]/15 p-3 text-xs space-y-1">
                    {p.title && <p className="font-bold">{p.title}</p>}
                    <p className="text-[#5A4D3E] dark:text-[#C8BCA8] line-clamp-3">{p.content}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
