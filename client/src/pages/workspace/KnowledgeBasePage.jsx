import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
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
  Table,
  useToast,
} from '@/components/ui';

export function KnowledgeBasePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [sourceType, setSourceType] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    companyName: '',
    role: '',
    topic: '',
    content: '',
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-kb', page, sourceType, search],
    queryFn: async () => {
      const { data: res } = await api.get('/ai/rag/kb', {
        params: { page, limit: 12, sourceType, search: search || undefined },
      });
      return res.data;
    },
  });

  const reindexMutation = useMutation({
    mutationFn: () => api.post('/ai/rag/kb/reindex'),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-kb'] });
      const s = res.data.data;
      toast({
        title: 'Knowledge base re-indexed',
        description: `Created: ${s.created}, Updated: ${s.updated}, Skipped unchanged: ${s.skipped}`,
        type: 'success',
      });
    },
    onError: (err) => toast({ title: 'Re-index failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const addDocMutation = useMutation({
    mutationFn: () => api.post('/ai/rag/kb', form),
    onSuccess: () => {
      setModalOpen(false);
      setForm({ title: '', companyName: '', role: '', topic: '', content: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-kb'] });
      toast({ title: 'Curated document indexed', type: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/ai/rag/kb/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-kb'] });
      toast({ title: 'Chunk removed', type: 'info' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const items = data?.items || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">RAG Knowledge Base Management</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Index approved college companies, drives, questions, and experiences into vector chunks.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => reindexMutation.mutate()}
            loading={reindexMutation.isPending}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Re-index College Records
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Prep Document
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 grid sm:grid-cols-2 gap-3">
          <Input
            aria-label="Search knowledge base"
            placeholder="Search indexed chunks..."
            leftIcon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Filter by source type"
            value={sourceType}
            onChange={(e) => {
              setSourceType(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All source types' },
              { value: 'company', label: 'Companies' },
              { value: 'drive', label: 'Drives' },
              { value: 'question', label: 'Questions' },
              { value: 'experience', label: 'Approved Experiences' },
              { value: 'curated', label: 'Curated Admin Docs' },
            ]}
          />
        </CardContent>
      </Card>

      {isLoading ? (
        <SkeletonCard />
      ) : isError ? (
        <EmptyState title="Could not load knowledge base" actionLabel="Retry" onAction={() => refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No indexed chunks found"
          description="Click Re-index College Records to populate embeddings."
        />
      ) : (
        <>
          <Table
            data={items}
            columns={[
              {
                key: 'sourceTitle',
                header: 'Source',
                render: (row) => (
                  <div className="max-w-md">
                    <div className="flex items-center gap-2 font-semibold text-xs">
                      <Badge variant="primary">{row.sourceType}</Badge>
                      <span className="truncate">{row.sourceTitle}</span>
                      {row.isSample && <Badge variant="amber">SAMPLE</Badge>}
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{row.content}</p>
                  </div>
                ),
              },
              {
                key: 'embedding',
                header: 'Embedding',
                render: (row) => (
                  <span className="text-xs text-slate-500">
                    {row.embeddingModel} ({row.embeddingDimensions}d)
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'Remove',
                render: (row) => (
                  <button
                    type="button"
                    aria-label="Delete chunk"
                    onClick={() => deleteMutation.mutate(row.id)}
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ),
              },
            ]}
          />
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Curated Knowledge Document">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addDocMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Company (optional)"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
            <Input
              label="Role / Topic"
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="kb-content" className="block text-sm font-medium">
              Preparation content
            </label>
            <textarea
              id="kb-content"
              rows={5}
              required
              minLength={20}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addDocMutation.isPending}>
              Index Document
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
