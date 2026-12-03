import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Building2, CheckCircle2, HelpCircle, MessageSquareText } from 'lucide-react';
import { api } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  SkeletonCard,
  Stepper,
  Table,
  Tabs,
} from '@/components/ui';

const PIE_COLORS = ['#4f46e5', '#7c3aed', '#f59e0b', '#10b981', '#06b6d4'];

export function CompanyDetailPage() {
  const { id } = useParams();
  const { resolvedTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('overview');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['company-detail', id],
    queryFn: async () => {
      const { data: res } = await api.get(`/companies/${id}`);
      return res.data;
    },
  });

  if (isLoading) return <SkeletonCard />;
  if (isError || !data?.company) {
    return (
      <EmptyState
        icon={Building2}
        title="Could not load company profile"
        actionLabel="Retry"
        onAction={() => refetch()}
      />
    );
  }

  const { company, groupedQuestions = [], experiences = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/companies"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All Companies
          </Link>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{company.name}</h1>
            <Badge variant="primary" className="uppercase">
              {company.tier?.replace('_', ' ')}
            </Badge>
            {company.isSample && <Badge variant="amber">Sample data</Badge>}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {company.industry} &bull; Avg {company.averagePackageLpa} LPA &bull; Source: {company.source}{' '}
            &bull; Updated {new Date(company.lastUpdated).toLocaleDateString()}
          </p>
        </div>
        <Link to="/study-plan">
          <Button>Create Prep Plan</Button>
        </Link>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'eligibility', label: 'Eligibility' },
          { id: 'rounds', label: 'Hiring Rounds' },
          { id: 'stats', label: 'Previous-Year Stats' },
          { id: 'roles', label: 'Most-Hired Roles' },
          { id: 'questions', label: 'Likely Questions' },
          { id: 'faqs', label: 'FAQs' },
          { id: 'experiences', label: `Experiences (${experiences.length})` },
        ]}
      />

      {activeTab === 'overview' && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {company.description || 'Company placement overview.'}
            </p>
            <div className="grid sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <p className="text-xs font-semibold text-slate-500">Package Range</p>
                <p className="text-lg font-extrabold mt-1">
                  {company.packageRange?.minLpa || company.averagePackageLpa} –{' '}
                  {company.packageRange?.maxLpa || company.averagePackageLpa} LPA
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <p className="text-xs font-semibold text-slate-500">Visited Years</p>
                <p className="text-lg font-extrabold mt-1">
                  {(company.visitedYears || []).join(', ') || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <p className="text-xs font-semibold text-slate-500">Key Skills</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {(company.requiredSkills || []).map((s) => (
                    <Badge key={s} variant="neutral">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'eligibility' && (
        <Card>
          <CardContent className="p-6 grid sm:grid-cols-3 gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Minimum CGPA</p>
              <p className="text-2xl font-extrabold mt-1">
                {company.eligibilitySummary?.minCgpa ?? 6.5}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Max Active Backlogs</p>
              <p className="text-2xl font-extrabold mt-1">
                {company.eligibilitySummary?.maxBacklogs ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Eligible Branches</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {(company.eligibilitySummary?.allowedBranches || ['All Branches']).map((b) => (
                  <Badge key={b} variant="primary">
                    {b}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'rounds' && (
        <Card>
          <CardHeader>
            <CardTitle>Typical Hiring Process</CardTitle>
          </CardHeader>
          <CardContent>
            <Stepper
              currentStep={0}
              steps={(company.hiringRoundsTemplate || []).map((r) => ({
                title: r.name,
                description: `${r.type.toUpperCase()} • ${r.durationMinutes} mins — ${r.summary}`,
              }))}
            />
          </CardContent>
        </Card>
      )}

      {activeTab === 'stats' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Students Hired Per Year</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={company.yearlyStats || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="year" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="studentsHired" name="Students Hired" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Table
            keyField="year"
            data={company.yearlyStats || []}
            columns={[
              { key: 'year', header: 'Year' },
              { key: 'studentsHired', header: 'Hired' },
              { key: 'roles', header: 'Roles', render: (row) => (row.roles || []).join(', ') },
              {
                key: 'pkg',
                header: 'Package Range',
                render: (row) => `${row.minPackageLpa} – ${row.maxPackageLpa} LPA`,
              },
            ]}
          />
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Most-Hired Roles (Bar)</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={company.mostHiredRoles || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={resolvedTheme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="role" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7c3aed" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Role Share (Donut)</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={company.mostHiredRoles || []}
                    dataKey="count"
                    nameKey="role"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={4}
                  >
                    {(company.mostHiredRoles || []).map((entry, idx) => (
                      <Cell key={entry.role} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'questions' && (
        <div className="space-y-4">
          {groupedQuestions.length === 0 ? (
            <EmptyState
              icon={HelpCircle}
              title="No likely questions reported yet"
              description="Questions submitted by students and alumni for this company will appear grouped by round and topic."
            />
          ) : (
            groupedQuestions.map((group) => (
              <Card key={group.roundType}>
                <CardHeader>
                  <CardTitle className="capitalize">{group.roundType} Round</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {group.topics.map((topicBlock) => (
                    <div key={topicBlock.topic} className="space-y-2">
                      <Badge variant="primary" className="uppercase">
                        {topicBlock.topic.replace('_', ' ')}
                      </Badge>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {topicBlock.questions.map((q) => (
                          <div
                            key={q.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-bold">{q.title}</p>
                              <Badge
                                variant={
                                  q.difficulty === 'hard'
                                    ? 'danger'
                                    : q.difficulty === 'medium'
                                      ? 'amber'
                                      : 'success'
                                }
                              >
                                {q.difficulty}
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400">{q.prompt}</p>
                            <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                              Reported by {q.reportedCount} students
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'faqs' && (
        <div className="space-y-3">
          {(company.faqs || []).map((faq, idx) => (
            <Card key={idx}>
              <CardContent className="p-5 space-y-1">
                <h3 className="font-bold text-sm">{faq.question}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">{faq.answer}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'experiences' && (
        <div className="space-y-3">
          {experiences.length === 0 ? (
            <EmptyState
              icon={MessageSquareText}
              title="No approved stories for this company yet"
              description="Check the Interview Experiences page or submit your own story!"
            />
          ) : (
            experiences.map((exp) => (
              <Card key={exp.id}>
                <CardContent className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{exp.role}</Badge>
                    <Badge variant="neutral">{exp.year}</Badge>
                    {exp.isVerifiedAlumni && (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Verified alumni
                      </Badge>
                    )}
                    {exp.isSample && <Badge variant="amber">Sample data</Badge>}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{exp.tips}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
