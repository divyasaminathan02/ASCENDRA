import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Code2,
  Plus,
  Trash2,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  SkeletonCard,
  Tabs,
  useToast,
} from '@/components/ui';

export function StudyPlanPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('plans');
  const [taskPage, setTaskPage] = useState(1);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState('arrays');

  const [planForm, setPlanForm] = useState({
    title: '',
    companyName: '',
    targetRole: 'Software Engineer',
    interviewDate: '',
    weeklyHours: '12',
  });

  const [taskForm, setTaskForm] = useState({
    title: '',
    studyPlanId: '',
    category: 'dsa',
    priority: 'medium',
    dueDate: '',
    reminderAt: '',
  });

  const { data: plannerData, isLoading, isError, refetch } = useQuery({
    queryKey: ['planner-plans', taskPage, priorityFilter],
    queryFn: async () => {
      const { data } = await api.get('/planner/plans', {
        params: { page: taskPage, limit: 8, priority: priorityFilter },
      });
      return data.data;
    },
  });

  const { data: dsaData, isLoading: loadingDsa } = useQuery({
    queryKey: ['planner-dsa'],
    queryFn: async () => {
      const { data } = await api.get('/planner/dsa');
      return data.data;
    },
  });

  const createPlanMutation = useMutation({
    mutationFn: (payload) => api.post('/planner/plans', payload),
    onSuccess: () => {
      setPlanModalOpen(false);
      setPlanForm({ title: '', companyName: '', targetRole: 'Software Engineer', interviewDate: '', weeklyHours: '12' });
      queryClient.invalidateQueries({ queryKey: ['planner-plans'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ title: 'Study plan created', description: 'Starter tasks added.', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const addTaskMutation = useMutation({
    mutationFn: (payload) => api.post('/planner/tasks', payload),
    onSuccess: () => {
      setTaskForm({ title: '', studyPlanId: '', category: 'dsa', priority: 'medium', dueDate: '', reminderAt: '' });
      queryClient.invalidateQueries({ queryKey: ['planner-plans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ title: 'Task added', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/planner/tasks/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner-plans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast({ title: 'Failed to update task', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id) => api.delete(`/planner/tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner-plans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast({ title: 'Failed to delete task', description: getApiErrorMessage(err), type: 'error' }),
  });

  const toggleDsaMutation = useMutation({
    mutationFn: ({ questionId, status }) => api.patch(`/planner/dsa/${questionId}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner-dsa'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast({ title: 'Failed to update DSA progress', description: getApiErrorMessage(err), type: 'error' }),
  });

  const plans = plannerData?.plans || [];
  const tasks = plannerData?.tasks || [];
  const pagination = plannerData?.pagination;
  const calendarEvents = plannerData?.calendarEvents || [];
  const dsaTopics = dsaData?.topics || [];
  const weakTopics = dsaData?.weakTopics || [];
  const activeTopicObj = dsaTopics.find((t) => t.key === selectedTopic) || dsaTopics[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Study Planner & DSA Tracker</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Company-focused study schedules, DSA topic mastery, and calm daily reminders.
          </p>
        </div>
        <Button onClick={() => setPlanModalOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Company Plan
        </Button>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'plans', label: 'Plans & Tasks', icon: BookOpen },
          { id: 'dsa', label: 'DSA Topic Tracker', icon: Code2 },
          { id: 'calendar', label: 'Calendar View', icon: CalendarDays },
        ]}
      />

      {activeTab === 'plans' && (
        <div className="space-y-6">
          {plans.length > 0 && (
            <div className="grid md:grid-cols-2 gap-4">
              {plans.map((plan) => (
                <Card key={plan.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          {plan.companyName && <Badge variant="primary">{plan.companyName}</Badge>}
                          {plan.isSample && <Badge variant="amber">Sample data</Badge>}
                        </div>
                        <h2 className="text-base font-bold mt-1.5">{plan.title}</h2>
                        <p className="text-xs text-slate-500">
                          {plan.targetRole}
                          {plan.interviewDate
                            ? ` • Interview: ${new Date(plan.interviewDate).toLocaleDateString()}`
                            : ''}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                        {plan.progressPercent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all"
                        style={{ width: `${plan.progressPercent}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Add Task */}
          <Card>
            <CardContent className="p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!taskForm.title.trim()) return;
                  addTaskMutation.mutate({
                    ...taskForm,
                    studyPlanId: taskForm.studyPlanId || undefined,
                    dueDate: taskForm.dueDate || undefined,
                    reminderAt: taskForm.reminderAt || undefined,
                  });
                }}
                className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
              >
                <div className="lg:col-span-2">
                  <Input
                    label="New task"
                    placeholder="e.g., Practice 3 graph BFS questions"
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  />
                </div>
                <Select
                  label="Priority"
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                  options={[
                    { value: 'high', label: 'High' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'low', label: 'Low' },
                  ]}
                />
                <Input
                  label="Due date"
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                />
                <Input
                  label="Reminder date"
                  type="date"
                  value={taskForm.reminderAt}
                  onChange={(e) => setTaskForm({ ...taskForm, reminderAt: e.target.value })}
                />
                <Button type="submit" loading={addTaskMutation.isPending}>
                  Add Task
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Tasks</h2>
            <div className="w-40">
              <Select
                aria-label="Filter tasks by priority"
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setTaskPage(1);
                }}
                options={[
                  { value: 'all', label: 'All priorities' },
                  { value: 'high', label: 'High' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'low', label: 'Low' },
                ]}
              />
            </div>
          </div>

          {isLoading ? (
            <SkeletonCard />
          ) : isError ? (
            <EmptyState title="Could not load tasks" actionLabel="Retry" onAction={() => refetch()} />
          ) : tasks.length === 0 ? (
            <EmptyState icon={BookOpen} title="No tasks yet" description="Add your first prep task above." />
          ) : (
            <>
              <div className="space-y-2.5">
                {tasks.map((task) => {
                  const isDone = task.status === 'done';
                  return (
                    <Card key={task.id}>
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            toggleTaskMutation.mutate({
                              id: task.id,
                              status: isDone ? 'todo' : 'done',
                            })
                          }
                          className="flex items-center gap-3 text-left flex-1 min-w-0"
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={
                                isDone
                                  ? 'line-through text-slate-400 text-sm font-medium truncate'
                                  : 'text-sm font-semibold truncate'
                              }
                            >
                              {task.title}
                            </p>
                            {task.dueDate && (
                              <p className="text-[11px] text-slate-500">
                                Due {new Date(task.dueDate).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          {task.isSample && <Badge variant="amber">SAMPLE</Badge>}
                          <Badge variant={task.priority === 'high' ? 'danger' : 'neutral'}>
                            {task.priority}
                          </Badge>
                          <button
                            type="button"
                            aria-label="Delete task"
                            onClick={() => deleteTaskMutation.mutate(task.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              <Pagination pagination={pagination} onPageChange={setTaskPage} />
            </>
          )}
        </div>
      )}

      {activeTab === 'dsa' && (
        <div className="space-y-6">
          {loadingDsa ? (
            <SkeletonCard />
          ) : (
            <>
              {weakTopics.length > 0 && (
                <Card className="border-amber-300 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10">
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div>
                        <p className="text-sm font-bold">Weak Topics Detected</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Based on your solved questions and assessment scores:{' '}
                          {weakTopics.slice(0, 4).map((t) => t.label).join(', ')}
                        </p>
                      </div>
                    </div>
                    <Badge variant="amber">
                      Overall Mastery: {dsaData?.overallMasteryPercent ?? 0}%
                    </Badge>
                  </CardContent>
                </Card>
              )}

              <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {dsaTopics.map((topic) => (
                  <button
                    key={topic.key}
                    type="button"
                    onClick={() => setSelectedTopic(topic.key)}
                    className={`rounded-2xl border p-3.5 text-left transition-colors ${
                      activeTopicObj?.key === topic.key
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-bold truncate">{topic.label}</p>
                      {topic.isWeak && <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {topic.doneCount}/{topic.totalCount} solved ({topic.completionPercent}%)
                    </p>
                  </button>
                ))}
              </div>

              {activeTopicObj && (
                <Card>
                  <CardHeader>
                    <CardTitle>{activeTopicObj.label} Questions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {activeTopicObj.questions.length === 0 ? (
                      <EmptyState title="No questions in this topic yet" />
                    ) : (
                      activeTopicObj.questions.map((q) => (
                        <div
                          key={q.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                        >
                          <div className="space-y-0.5 max-w-xl">
                            <div className="flex items-center gap-2">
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
                              {q.isSample && <Badge variant="amber">SAMPLE</Badge>}
                            </div>
                            <p className="text-xs text-slate-500">{q.prompt}</p>
                          </div>
                          <Select
                            aria-label={`Status for ${q.title}`}
                            value={q.status}
                            onChange={(e) =>
                              toggleDsaMutation.mutate({
                                questionId: q.id,
                                status: e.target.value,
                              })
                            }
                            options={[
                              { value: 'todo', label: 'To Do' },
                              { value: 'in_progress', label: 'In Progress' },
                              { value: 'done', label: 'Solved' },
                            ]}
                          />
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'calendar' && (
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Interviews & Deadlines</CardTitle>
          </CardHeader>
          <CardContent>
            {calendarEvents.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No dated events yet"
                description="Add interview dates to study plans or due dates to tasks to see them on your calendar."
              />
            ) : (
              <div className="space-y-3">
                {calendarEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-indigo-50 dark:bg-indigo-500/15 px-3 py-2 text-center">
                        <span className="block text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                          {new Date(ev.date).toLocaleDateString(undefined, { month: 'short' })}
                        </span>
                        <span className="block text-base font-extrabold">
                          {new Date(ev.date).getDate()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-bold">{ev.title}</p>
                        <p className="text-xs text-slate-500 capitalize">{ev.kind}</p>
                      </div>
                    </div>
                    <Badge variant={ev.kind === 'interview' ? 'amber' : 'primary'}>
                      {ev.status || ev.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Modal open={planModalOpen} onClose={() => setPlanModalOpen(false)} title="Create Company Study Plan">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPlanMutation.mutate(planForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Plan title"
            required
            placeholder="e.g. Nimbus Cloud Labs 2-Week Sprint"
            value={planForm.title}
            onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
          />
          <Input
            label="Target company"
            placeholder="e.g. Nimbus Cloud Labs"
            value={planForm.companyName}
            onChange={(e) => setPlanForm({ ...planForm, companyName: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Target role"
              value={planForm.targetRole}
              onChange={(e) => setPlanForm({ ...planForm, targetRole: e.target.value })}
            />
            <Input
              label="Interview date"
              type="date"
              value={planForm.interviewDate}
              onChange={(e) => setPlanForm({ ...planForm, interviewDate: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPlanModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createPlanMutation.isPending}>
              Create Plan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
