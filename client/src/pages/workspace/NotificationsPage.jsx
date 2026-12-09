import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Pagination,
  Select,
  SkeletonCard,
  useToast,
} from '@/components/ui';

export function NotificationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [type, setType] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notifications-page', page, type, unreadOnly],
    queryFn: async () => {
      const { data: res } = await api.get('/notifications', {
        params: { page, limit: 12, type, unreadOnly: unreadOnly ? 'true' : undefined },
      });
      return res.data;
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
    },
    onError: (err) =>
      toast({
        title: 'Could not mark notification as read',
        description: err?.response?.data?.error?.message || 'Please try again.',
        type: 'error',
      }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      toast({ title: 'All caught up!', type: 'success' });
    },
    onError: (err) =>
      toast({
        title: 'Could not mark all notifications as read',
        description: err?.response?.data?.error?.message || 'Please try again.',
        type: 'error',
      }),
  });

  const notifications = data?.notifications || [];
  const pagination = data?.pagination;
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">Notification Center</h1>
            <Badge variant={unreadCount > 0 ? 'amber' : 'neutral'}>{unreadCount} unread</Badge>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Deadlines, new campus drives, story moderation updates, and study reminders.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={() => markAllMutation.mutate()}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-52">
          <Select
            aria-label="Filter notifications by type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All notification types' },
              { value: 'deadline', label: 'Deadlines' },
              { value: 'new_drive', label: 'New Drives' },
              { value: 'moderation_result', label: 'Moderation Results' },
              { value: 'reminder', label: 'Reminders' },
            ]}
          />
        </div>
        <Button
          size="sm"
          variant={unreadOnly ? 'primary' : 'outline'}
          onClick={() => {
            setUnreadOnly((v) => !v);
            setPage(1);
          }}
        >
          Unread only
        </Button>
      </div>

      {isLoading ? (
        <SkeletonCard />
      ) : isError ? (
        <EmptyState title="Could not load notifications" actionLabel="Retry" onAction={() => refetch()} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications here"
          description="You are completely caught up on drives, reminders, and updates."
        />
      ) : (
        <>
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <Card
                key={n.id}
                className={!n.isRead ? 'border-indigo-300 dark:border-indigo-500/40' : ''}
              >
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary" className="uppercase">
                        {n.type?.replace('_', ' ')}
                      </Badge>
                      {n.isSample && <Badge variant="amber">SAMPLE</Badge>}
                      {!n.isRead && <Badge variant="warning">Unread</Badge>}
                    </div>
                    <h2 className="text-sm font-bold">{n.title}</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {n.link && (
                      <Link to={n.link}>
                        <Button size="sm" variant="outline">
                          Open
                        </Button>
                      </Link>
                    )}
                    {!n.isRead && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => markOneMutation.mutate(n.id)}
                      >
                        Mark read
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
