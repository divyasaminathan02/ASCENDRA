import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Bookmark,
  CheckCircle2,
  Flag,
  MessageCircle,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  ThumbsUp,
  Trash2,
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
  Modal,
  Pagination,
  Select,
  SkeletonCard,
  useToast,
} from '@/components/ui';

export function ExperiencesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState('all');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExp, setEditingExp] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');
  const [expandedCommentsId, setExpandedCommentsId] = useState(null);
  const [commentText, setCommentText] = useState('');

  const [form, setForm] = useState({
    companyName: '',
    role: '',
    year: '2026',
    outcome: 'selected',
    difficulty: 'medium',
    roundsText: 'Online Assessment | Technical Round 1 | HR',
    questionsText: '',
    codingProblemsText: '',
    aptitudeQuestionsText: '',
    hrQuestionsText: '',
    topicsText: 'DSA, DBMS, System Design',
    supportingDocumentUrl: '',
    tips: '',
    isAnonymous: false,
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'experiences',
      page,
      search,
      scope,
      companyFilter,
      roleFilter,
      yearFilter,
      topicFilter,
      verifiedOnly,
      bookmarkedOnly,
    ],
    queryFn: async () => {
      const { data: res } = await api.get('/experiences', {
        params: {
          page,
          limit: 6,
          scope,
          search: search || undefined,
          company: companyFilter,
          role: roleFilter,
          year: yearFilter,
          topic: topicFilter,
          verifiedOnly: verifiedOnly ? 'true' : undefined,
          bookmarkedOnly: bookmarkedOnly ? 'true' : undefined,
        },
      });
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editingExp
        ? api.patch(`/experiences/${editingExp.id}`, payload)
        : api.post('/experiences', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['experiences'] });
      setModalOpen(false);
      setEditingExp(null);
      toast({
        title: editingExp ? 'Story updated' : 'Submitted for review',
        description: editingExp
          ? 'Your changes have been saved.'
          : 'Your placement story is queued for officer review.',
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/experiences/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['experiences'] });
      toast({ title: 'Experience deleted', type: 'info' });
    },
  });

  const upvoteMutation = useMutation({
    mutationFn: (id) => api.post(`/experiences/${id}/upvote`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['experiences'] }),
    onError: (err) => toast({ title: 'Action failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const bookmarkMutation = useMutation({
    mutationFn: (id) => api.post(`/experiences/${id}/bookmark`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['experiences'] }),
    onError: (err) => toast({ title: 'Action failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const commentMutation = useMutation({
    mutationFn: ({ id, text }) => api.post(`/experiences/${id}/comments`, { text }),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['experiences'] });
      toast({ title: 'Comment posted', type: 'success' });
    },
    onError: (err) => toast({ title: 'Comment failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const reportMutation = useMutation({
    mutationFn: ({ id, reason }) => api.post(`/experiences/${id}/report`, { reason }),
    onSuccess: () => {
      setReportTarget(null);
      setReportReason('');
      toast({ title: 'Report submitted', description: 'Placement officers will review it.', type: 'info' });
    },
    onError: (err) => toast({ title: 'Report failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const openCreateModal = () => {
    setEditingExp(null);
    setForm({
      companyName: '',
      role: '',
      year: '2026',
      outcome: 'selected',
      difficulty: 'medium',
      roundsText: 'Online Assessment | Technical Round 1 | HR',
      questionsText: '',
      tips: '',
      isAnonymous: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (exp) => {
    setEditingExp(exp);
    setForm({
      companyName: exp.companyName,
      role: exp.role,
      year: String(exp.year || 2026),
      outcome: exp.outcome,
      difficulty: exp.difficulty,
      roundsText: (exp.roundsSummary || []).map((r) => r.roundName).join(' | '),
      questionsText: (exp.questionsAsked || []).join('\n'),
      tips: exp.tips || '',
      isAnonymous: Boolean(exp.isAnonymous),
    });
    setModalOpen(true);
  };

  const experiences = data?.items || [];
  const pagination = data?.pagination;
  const facets = data?.facets || { companies: [], roles: [], years: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight">
            Alumni & Student Interview Vault
          </h1>
          <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
            Browse verified alumni interview breakdowns and community-contributed placement notes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {['admin', 'superadmin'].includes(user?.role) && (
            <Link to="/admin/college">
              <Button variant="outline" size="sm">
                Moderation Queue
              </Button>
            </Link>
          )}
          {user && user.role !== 'incoming_student' && (
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Share Experience
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              aria-label="Search experiences"
              placeholder="Search company, role, or tips..."
              leftIcon={Search}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Filter by company"
              value={companyFilter}
              onChange={(e) => {
                setCompanyFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All companies' },
                ...facets.companies.map((c) => ({ value: c, label: c })),
              ]}
            />
            <Select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All roles' },
                ...facets.roles.map((r) => ({ value: r, label: r })),
              ]}
            />
            <Select
              aria-label="Filter by year"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All years' },
                ...facets.years.map((y) => ({ value: String(y), label: String(y) })),
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {user?.collegeId && (
              <Select
                aria-label="Filter scope"
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value);
                  setPage(1);
                }}
                className="w-44"
                options={[
                  { value: 'all', label: 'All Colleges' },
                  { value: 'college', label: 'My College Only' },
                ]}
              />
            )}
            <Select
              aria-label="Filter by topic"
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value);
                setPage(1);
              }}
              className="w-44"
              options={[
                { value: 'all', label: 'All topics' },
                ...(facets.topics || []).map((t) => ({ value: t, label: t })),
              ]}
            />
            <Button
              size="sm"
              variant={verifiedOnly ? 'primary' : 'outline'}
              onClick={() => {
                setVerifiedOnly((v) => !v);
                setPage(1);
              }}
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              Verified alumni only
            </Button>
            {user && (
              <Button
                size="sm"
                variant={bookmarkedOnly ? 'primary' : 'outline'}
                onClick={() => {
                  setBookmarkedOnly((v) => !v);
                  setPage(1);
                }}
              >
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                Bookmarked
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : isError ? (
        <EmptyState title="Could not load stories" actionLabel="Retry" onAction={() => refetch()} />
      ) : experiences.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No interview stories match these filters"
          description="Try resetting filters or share your own interview experience."
          actionLabel="Share Experience"
          onAction={openCreateModal}
        />
      ) : (
        <>
          <div className="grid md:grid-cols-2 gap-4">
            {experiences.map((exp) => (
              <Card key={exp.id}>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="primary">{exp.companyName}</Badge>
                        <Badge variant="neutral">{exp.year}</Badge>
                        {exp.isVerifiedAlumni && (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Verified alumni
                          </Badge>
                        )}
                        {exp.verificationStatus === 'pending' && (
                          <Badge variant="warning">Pending review</Badge>
                        )}
                        {exp.isSample && <Badge variant="amber">Sample data</Badge>}
                      </div>
                      <h2 className="text-lg font-bold mt-2">{exp.role}</h2>
                      <p className="text-xs text-slate-500">
                        By {exp.author?.name} &bull; {exp.difficulty} difficulty
                      </p>
                    </div>
                    <Badge variant={exp.outcome === 'selected' ? 'success' : 'neutral'}>
                      {exp.outcome}
                    </Badge>
                  </div>

                  {exp.questionsAsked?.length > 0 && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1 text-xs">
                      <p className="font-bold text-slate-700 dark:text-slate-200">Questions Asked:</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                        {exp.questionsAsked.slice(0, 3).map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {exp.tips && (
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {exp.tips}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => upvoteMutation.mutate(exp.id)}
                        className={`inline-flex items-center gap-1 font-semibold ${
                          exp.hasUpvoted ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        {exp.upvoteCount}
                      </button>
                      <button
                        type="button"
                        onClick={() => bookmarkMutation.mutate(exp.id)}
                        aria-label="Bookmark experience"
                        className={`inline-flex items-center gap-1 font-semibold ${
                          exp.hasBookmarked ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                        {exp.bookmarkCount}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCommentsId(expandedCommentsId === exp.id ? null : exp.id)
                        }
                        className="inline-flex items-center gap-1 font-semibold text-slate-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {exp.commentsCount}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {exp.isOwner && (
                        <>
                          <button
                            type="button"
                            aria-label="Edit story"
                            onClick={() => openEditModal(exp)}
                            className="p-1 text-slate-500 hover:text-indigo-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete story"
                            onClick={() => deleteMutation.mutate(exp.id)}
                            className="p-1 text-slate-500 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label="Report story"
                        onClick={() => setReportTarget(exp)}
                        className="p-1 text-slate-400 hover:text-amber-600"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {expandedCommentsId === exp.id && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {(exp.comments || []).map((c) => (
                          <div
                            key={c._id}
                            className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 text-xs"
                          >
                            <span className="font-bold">{c.authorName}: </span>
                            <span className="text-slate-600 dark:text-slate-300">{c.text}</span>
                          </div>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!commentText.trim()) return;
                          commentMutation.mutate({ id: exp.id, text: commentText });
                        }}
                        className="flex gap-2"
                      >
                        <Input
                          aria-label="Add a comment"
                          placeholder="Ask a follow-up question..."
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                        />
                        <Button size="sm" type="submit" loading={commentMutation.isPending}>
                          Post
                        </Button>
                      </form>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      {/* Submit / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingExp ? 'Edit Interview Experience' : 'Share Interview Experience'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const roundsSummary = form.roundsText
              .split('|')
              .map((s) => s.trim())
              .filter(Boolean)
              .map((roundName) => ({ roundName, roundType: 'technical', notes: '' }));
            const questionsAsked = form.questionsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            const codingProblems = (form.codingProblemsText || '')
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            const aptitudeQuestions = (form.aptitudeQuestionsText || '')
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            const hrQuestions = (form.hrQuestionsText || '')
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            const topicsCovered = (form.topicsText || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

            saveMutation.mutate({
              companyName: form.companyName,
              role: form.role,
              year: Number(form.year),
              outcome: form.outcome,
              difficulty: form.difficulty,
              roundsSummary,
              questionsAsked,
              codingProblems,
              aptitudeQuestions,
              hrQuestions,
              topicsCovered,
              supportingDocumentUrl: form.supportingDocumentUrl || '',
              tips: form.tips,
              isAnonymous: form.isAnonymous,
            });
          }}
          className="space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Company name"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
            <Input
              label="Role"
              required
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Input
              label="Year"
              type="number"
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
            />
            <Select
              label="Outcome"
              value={form.outcome}
              onChange={(e) => setForm({ ...form, outcome: e.target.value })}
              options={[
                { value: 'selected', label: 'Selected' },
                { value: 'ongoing', label: 'Ongoing' },
                { value: 'waitlisted', label: 'Waitlisted' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />
            <Select
              label="Difficulty"
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              options={[
                { value: 'easy', label: 'Easy' },
                { value: 'medium', label: 'Medium' },
                { value: 'hard', label: 'Hard' },
              ]}
            />
          </div>
          <Input
            label="Rounds (separated by |)"
            value={form.roundsText}
            onChange={(e) => setForm({ ...form, roundsText: e.target.value })}
          />
          <div className="space-y-1.5">
            <label htmlFor="exp-questions" className="block text-sm font-medium">
              Technical & Coding Questions (one per line)
            </label>
            <textarea
              id="exp-questions"
              rows={3}
              value={form.questionsText}
              onChange={(e) => setForm({ ...form, questionsText: e.target.value })}
              className="w-full rounded-xl border border-[#82715D]/35 dark:border-[#D5C4A1]/20 bg-[#FFFDF8] dark:bg-[#171613]/90 p-3 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Topics Covered (comma-separated)"
              placeholder="DSA, DBMS, OS, System Design"
              value={form.topicsText || ''}
              onChange={(e) => setForm({ ...form, topicsText: e.target.value })}
            />
            <Input
              label="Supporting Document URL (optional)"
              placeholder="https://..."
              value={form.supportingDocumentUrl || ''}
              onChange={(e) => setForm({ ...form, supportingDocumentUrl: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="exp-tips" className="block text-sm font-medium">
              Preparation tips
            </label>
            <textarea
              id="exp-tips"
              rows={3}
              value={form.tips}
              onChange={(e) => setForm({ ...form, tips: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={form.isAnonymous}
              onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
              className="rounded border-slate-300"
            />
            Post anonymously (your name is hidden from peers)
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editingExp ? 'Save Changes' : 'Submit Experience'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Report Interview Story"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reportMutation.mutate({ id: reportTarget.id, reason: reportReason });
          }}
          className="space-y-4"
        >
          <Input
            label="Reason for reporting"
            required
            placeholder="e.g., Incorrect role or spam content"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReportTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={reportMutation.isPending}>
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
