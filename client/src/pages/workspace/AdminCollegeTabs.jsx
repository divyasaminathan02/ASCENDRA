import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Plus, Save, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  useToast,
} from '@/components/ui';

export function AdminCollegeProfileTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: college, isLoading } = useQuery({
    queryKey: ['admin-college-profile'],
    queryFn: async () => {
      const { data } = await api.get('/admin/college-profile');
      return data.data;
    },
  });

  const [form, setForm] = useState({
    description: '',
    website: '',
    placementPortalUrl: '',
    officialReportsUrl: '',
    accreditation: '',
    degreesText: '',
    admissionOverview: '',
    entranceExamsText: '',
    cutoffSummary: '',
    eligibilityNotes: '',
    academicYear: '2025-2026',
    statYear: '2026',
    highestPackageLpa: '',
    averagePackageLpa: '',
    medianPackageLpa: '',
    studentsPlaced: '',
    totalOffers: '',
  });

  useEffect(() => {
    if (!college) return;
    const latestStat =
      Array.isArray(college.placementStatsByYear) && college.placementStatsByYear.length
        ? [...college.placementStatsByYear].sort((a, b) => b.year - a.year)[0]
        : null;
    setForm({
      description: college.description || '',
      website: college.website || '',
      placementPortalUrl: college.placementPortalUrl || '',
      officialReportsUrl: college.officialReportsUrl || '',
      accreditation: college.accreditation || '',
      degreesText: (college.degreesOffered || []).join(', '),
      admissionOverview: college.admissionInfo?.overview || '',
      entranceExamsText: (college.admissionInfo?.entranceExams || []).join(', '),
      cutoffSummary: college.admissionInfo?.cutoffSummary || '',
      eligibilityNotes: college.admissionInfo?.eligibilityNotes || '',
      academicYear: latestStat?.academicYear || '2025-2026',
      statYear: String(latestStat?.year || 2026),
      highestPackageLpa: latestStat?.highestPackageLpa ?? '',
      averagePackageLpa: latestStat?.averagePackageLpa ?? '',
      medianPackageLpa: latestStat?.medianPackageLpa ?? '',
      studentsPlaced: latestStat?.studentsPlaced ?? '',
      totalOffers: latestStat?.totalOffers ?? '',
    });
  }, [college]);

  const saveMutation = useMutation({
    mutationFn: (payload) => api.patch('/admin/college-profile', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-college-profile'] });
      toast({ title: 'College profile & placement statistics saved', type: 'success' });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const handleSave = (e) => {
    e.preventDefault();
    const numOrNull = (val) => (val === '' || val === null ? null : Number(val));
    const existingStats = (college?.placementStatsByYear || []).filter(
      (s) => Number(s.year) !== Number(form.statYear)
    );
    const updatedStat = {
      academicYear: form.academicYear,
      year: Number(form.statYear),
      highestPackageLpa: numOrNull(form.highestPackageLpa),
      averagePackageLpa: numOrNull(form.averagePackageLpa),
      medianPackageLpa: numOrNull(form.medianPackageLpa),
      studentsPlaced: numOrNull(form.studentsPlaced),
      totalOffers: numOrNull(form.totalOffers),
      sourceUrl: form.officialReportsUrl || '',
    };

    saveMutation.mutate({
      description: form.description,
      website: form.website,
      placementPortalUrl: form.placementPortalUrl,
      officialReportsUrl: form.officialReportsUrl,
      accreditation: form.accreditation,
      degreesOffered: form.degreesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      admissionInfo: {
        overview: form.admissionOverview,
        entranceExams: form.entranceExamsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        cutoffSummary: form.cutoffSummary,
        eligibilityNotes: form.eligibilityNotes,
      },
      placementStatsByYear: [...existingStats, updatedStat],
    });
  };

  if (isLoading) return <Card><CardContent className="p-6 text-sm text-[#82715D]">Loading college profile...</CardContent></Card>;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Institutional Identity & Admissions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#D5C4A1]">
              About College
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-[#82715D]/35 dark:border-[#D5C4A1]/20 bg-[#FFFDF8] dark:bg-[#171613]/90 p-3 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Official Website"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
            <Input
              label="Placement Portal URL"
              value={form.placementPortalUrl}
              onChange={(e) => setForm({ ...form, placementPortalUrl: e.target.value })}
            />
            <Input
              label="Accreditation / Ranking"
              value={form.accreditation}
              onChange={(e) => setForm({ ...form, accreditation: e.target.value })}
            />
            <Input
              label="Degrees Offered (comma-separated)"
              value={form.degreesText}
              onChange={(e) => setForm({ ...form, degreesText: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Entrance Exams (comma-separated)"
              value={form.entranceExamsText}
              onChange={(e) => setForm({ ...form, entranceExamsText: e.target.value })}
            />
            <Input
              label="Cutoff Summary"
              value={form.cutoffSummary}
              onChange={(e) => setForm({ ...form, cutoffSummary: e.target.value })}
            />
          </div>
          <Input
            label="Admissions & Eligibility Overview"
            value={form.admissionOverview}
            onChange={(e) => setForm({ ...form, admissionOverview: e.target.value })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Published Annual Placement Statistics</CardTitle>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <Input
            label="Academic Year"
            value={form.academicYear}
            onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
          />
          <Input
            label="Year"
            type="number"
            value={form.statYear}
            onChange={(e) => setForm({ ...form, statYear: e.target.value })}
          />
          <Input
            label="Highest CTC (LPA)"
            type="number"
            step="0.1"
            value={form.highestPackageLpa}
            onChange={(e) => setForm({ ...form, highestPackageLpa: e.target.value })}
          />
          <Input
            label="Average CTC (LPA)"
            type="number"
            step="0.1"
            value={form.averagePackageLpa}
            onChange={(e) => setForm({ ...form, averagePackageLpa: e.target.value })}
          />
          <Input
            label="Median CTC (LPA)"
            type="number"
            step="0.1"
            value={form.medianPackageLpa}
            onChange={(e) => setForm({ ...form, medianPackageLpa: e.target.value })}
          />
          <Input
            label="Students Placed"
            type="number"
            value={form.studentsPlaced}
            onChange={(e) => setForm({ ...form, studentsPlaced: e.target.value })}
          />
          <Input
            label="Total Offers"
            type="number"
            value={form.totalOffers}
            onChange={(e) => setForm({ ...form, totalOffers: e.target.value })}
          />
          <Input
            label="Evidence / Official Report URL"
            value={form.officialReportsUrl}
            onChange={(e) => setForm({ ...form, officialReportsUrl: e.target.value })}
          />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={saveMutation.isPending}>
          <Save className="h-4 w-4" /> Save College Profile
        </Button>
      </div>
    </form>
  );
}

export function AdminDepartmentsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', code: '', degree: 'B.Tech', seats: '120', hodName: '' });

  const { data: departments = [] } = useQuery({
    queryKey: ['admin-departments'],
    queryFn: async () => {
      const { data } = await api.get('/admin/departments');
      return data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/departments', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
      setForm({ name: '', code: '', degree: 'B.Tech', seats: '120', hodName: '' });
      toast({ title: 'Department added', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/departments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
      toast({ title: 'Department deleted', type: 'info' });
    },
  });

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle>Add Academic Department</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate({
                name: form.name,
                code: form.code,
                degree: form.degree,
                seats: form.seats ? Number(form.seats) : null,
                hodName: form.hodName,
              });
            }}
            className="space-y-3"
          >
            <Input
              label="Department Name"
              required
              placeholder="Computer Science & Engineering"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Code"
                placeholder="CSE"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
              <Input
                label="Degree"
                value={form.degree}
                onChange={(e) => setForm({ ...form, degree: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Intake Seats"
                type="number"
                value={form.seats}
                onChange={(e) => setForm({ ...form, seats: e.target.value })}
              />
              <Input
                label="Head of Department"
                value={form.hodName}
                onChange={(e) => setForm({ ...form, hodName: e.target.value })}
              />
            </div>
            <Button type="submit" loading={createMutation.isPending}>
              <Plus className="h-4 w-4" /> Add Department
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-7">
        <CardHeader>
          <CardTitle>College Departments ({departments.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {departments.length === 0 ? (
            <p className="text-sm text-[#82715D]">No custom departments added yet.</p>
          ) : (
            departments.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-xl border border-[#D5C4A1]/20 p-3.5 text-sm"
              >
                <div>
                  <p className="font-bold">
                    {d.name} {d.code ? `(${d.code})` : ''}
                  </p>
                  <p className="text-xs text-[#82715D]">
                    {d.degree} • {d.seats != null ? `${d.seats} seats` : 'Intake N/A'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(d.id)}
                  className="text-[#82715D] hover:text-[#E07D75]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminAssessmentsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'technical',
    departmentsText: '',
    yearsText: '',
    durationMinutes: '30',
    scheduledAt: '',
    dueAt: '',
    qPrompt: '',
    qOptA: '',
    qOptB: '',
    qOptC: '',
    qOptD: '',
    qCorrect: '',
    qTopic: 'DSA',
  });

  const { data: items = [] } = useQuery({
    queryKey: ['admin-assessments'],
    queryFn: async () => {
      const { data } = await api.get('/admin/assessments');
      return data.data;
    },
  });

  const { data: analytics } = useQuery({
    queryKey: ['admin-assessment-analytics', selectedId],
    queryFn: async () => {
      const { data } = await api.get(`/admin/assessments/${selectedId}/analytics`);
      return data.data;
    },
    enabled: Boolean(selectedId),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/assessments', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-assessments'] });
      setForm({
        title: '',
        description: '',
        category: 'technical',
        departmentsText: '',
        yearsText: '',
        durationMinutes: '30',
        scheduledAt: '',
        dueAt: '',
        qPrompt: '',
        qOptA: '',
        qOptB: '',
        qOptC: '',
        qOptD: '',
        qCorrect: '',
        qTopic: 'DSA',
      });
      toast({ title: 'College assessment published', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/assessments/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-assessments'] });
      toast({ title: 'Assessment deleted', type: 'info' });
    },
  });

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Create College-Specific Mock Test</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const options = [form.qOptA, form.qOptB, form.qOptC, form.qOptD].filter(Boolean);
                createMutation.mutate({
                  title: form.title,
                  description: form.description,
                  category: form.category,
                  allowedDepartments: form.departmentsText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  allowedGraduationYears: form.yearsText
                    .split(',')
                    .map((s) => Number(s.trim()))
                    .filter((n) => !Number.isNaN(n) && n > 2000),
                  durationMinutes: Number(form.durationMinutes || 30),
                  scheduledAt: form.scheduledAt || null,
                  dueAt: form.dueAt || null,
                  questions: [
                    {
                      prompt: form.qPrompt,
                      type: options.length >= 2 ? 'mcq' : 'short',
                      options,
                      correctAnswer: form.qCorrect,
                      topic: form.qTopic || 'General',
                      marks: 10,
                    },
                  ],
                });
              }}
              className="space-y-3"
            >
              <Input
                label="Assessment Title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  options={[
                    { value: 'technical', label: 'Technical' },
                    { value: 'aptitude', label: 'Aptitude' },
                    { value: 'coding', label: 'Coding' },
                    { value: 'mixed', label: 'Mixed Mock' },
                  ]}
                />
                <Input
                  label="Duration (min)"
                  type="number"
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Eligible Depts (blank=all)"
                  placeholder="Computer Science, ECE"
                  value={form.departmentsText}
                  onChange={(e) => setForm({ ...form, departmentsText: e.target.value })}
                />
                <Input
                  label="Grad Years (blank=all)"
                  placeholder="2026, 2027"
                  value={form.yearsText}
                  onChange={(e) => setForm({ ...form, yearsText: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Start Date/Time (optional)"
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                />
                <Input
                  label="End Date/Time (optional)"
                  type="datetime-local"
                  value={form.dueAt}
                  onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                />
              </div>
              <Input
                label="Question Prompt"
                required
                value={form.qPrompt}
                onChange={(e) => setForm({ ...form, qPrompt: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Option A"
                  value={form.qOptA}
                  onChange={(e) => setForm({ ...form, qOptA: e.target.value })}
                />
                <Input
                  placeholder="Option B"
                  value={form.qOptB}
                  onChange={(e) => setForm({ ...form, qOptB: e.target.value })}
                />
                <Input
                  placeholder="Option C"
                  value={form.qOptC}
                  onChange={(e) => setForm({ ...form, qOptC: e.target.value })}
                />
                <Input
                  placeholder="Option D"
                  value={form.qOptD}
                  onChange={(e) => setForm({ ...form, qOptD: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Correct Answer"
                  required
                  value={form.qCorrect}
                  onChange={(e) => setForm({ ...form, qCorrect: e.target.value })}
                />
                <Input
                  label="Topic"
                  value={form.qTopic}
                  onChange={(e) => setForm({ ...form, qTopic: e.target.value })}
                />
              </div>
              <Button type="submit" loading={createMutation.isPending}>
                Publish College Assessment
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Published College Assessments ({items.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D5C4A1]/20 p-3.5 text-sm"
              >
                <div>
                  <p className="font-bold">{a.title}</p>
                  <p className="text-xs text-[#82715D]">
                    {a.category} • {a.questionCount} questions • {a.attemptsCount || 0} attempts
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setSelectedId(a.id)}>
                    <BarChart3 className="h-3.5 w-3.5" /> Analytics
                  </Button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(a.id)}
                    className="text-[#82715D] hover:text-[#E07D75]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {analytics && (
        <Card>
          <CardHeader>
            <CardTitle>
              Student Analytics: {analytics.assessmentTitle} ({analytics.totalAttempts} attempts • Avg{' '}
              {analytics.avgPercentage}%)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {analytics.attempts?.map((att) => (
              <div
                key={att.id}
                className="flex items-center justify-between rounded-xl border border-[#D5C4A1]/15 p-3 text-xs"
              >
                <div>
                  <p className="font-bold">{att.student?.name}</p>
                  <p className="text-[#82715D]">{att.student?.department} • {att.student?.graduationYear}</p>
                </div>
                <Badge variant="success">
                  {att.score}/{att.maxScore} ({att.percentage}%)
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
