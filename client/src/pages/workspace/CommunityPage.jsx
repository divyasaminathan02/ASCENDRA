import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Check,
  Heart,
  MessageCircle,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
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
  Select,
  SkeletonCard,
  Tabs,
  useToast,
} from '@/components/ui';

const CATEGORY_LABELS = {
  incoming_student: 'Incoming Student',
  current_student: 'Current Student',
  student: 'Current Student',
  alumni: 'Alumni',
};

export function CommunityPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('feed');
  const [postTypeFilter, setPostTypeFilter] = useState('all');
  const [postSearch, setPostSearch] = useState('');
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [commentInput, setCommentInput] = useState('');

  const [newPost, setNewPost] = useState({
    postType: 'update',
    title: '',
    content: '',
    companyName: '',
    tagsText: '',
    visibility: 'public',
  });

  const [dirSearch, setDirSearch] = useState('');
  const [dirCategory, setDirCategory] = useState('all');
  const [dirMentorsOnly, setDirMentorsOnly] = useState(false);

  const [connectTarget, setConnectTarget] = useState(null);
  const [connectNote, setConnectNote] = useState('');
  const [isMentorshipReq, setIsMentorshipReq] = useState(false);

  const { data: postsData, isLoading: loadingPosts } = useQuery({
    queryKey: ['community-posts', postTypeFilter, postSearch],
    queryFn: async () => {
      const { data } = await api.get('/community/posts', {
        params: {
          postType: postTypeFilter,
          search: postSearch || undefined,
          limit: 15,
        },
      });
      return data.data;
    },
  });

  const { data: dirData, isLoading: loadingDir } = useQuery({
    queryKey: ['community-directory', dirSearch, dirCategory, dirMentorsOnly],
    queryFn: async () => {
      const { data } = await api.get('/community/directory', {
        params: {
          search: dirSearch || undefined,
          category: dirCategory,
          openToMentor: dirMentorsOnly ? 'true' : undefined,
          limit: 15,
        },
      });
      return data.data;
    },
  });

  const { data: connections = [] } = useQuery({
    queryKey: ['community-connections'],
    queryFn: async () => {
      const { data } = await api.get('/community/connections');
      return data.data;
    },
    enabled: isAuthenticated,
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['post-comments', expandedPostId],
    queryFn: async () => {
      const { data } = await api.get(`/community/posts/${expandedPostId}/comments`);
      return data.data;
    },
    enabled: Boolean(expandedPostId),
  });

  const createPostMutation = useMutation({
    mutationFn: (payload) => api.post('/community/posts', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
      setNewPost({
        postType: 'update',
        title: '',
        content: '',
        companyName: '',
        tagsText: '',
        visibility: 'public',
      });
      toast({ title: 'Published to student community', type: 'success' });
    },
    onError: (err) => toast({ title: 'Could not publish', description: getApiErrorMessage(err), type: 'error' }),
  });

  const likeMutation = useMutation({
    mutationFn: (id) => api.post(`/community/posts/${id}/like`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['community-posts'] }),
    onError: (err) => toast({ title: 'Could not react', description: getApiErrorMessage(err), type: 'error' }),
  });

  const commentMutation = useMutation({
    mutationFn: ({ id, content }) => api.post(`/community/posts/${id}/comments`, { content }),
    onSuccess: () => {
      setCommentInput('');
      queryClient.invalidateQueries({ queryKey: ['post-comments', expandedPostId] });
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
    onError: (err) => toast({ title: 'Comment failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const deletePostMutation = useMutation({
    mutationFn: (id) => api.delete(`/community/posts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
      toast({ title: 'Post removed', type: 'success' });
    },
    onError: (err) => toast({ title: 'Could not remove post', description: getApiErrorMessage(err), type: 'error' }),
  });

  const connectMutation = useMutation({
    mutationFn: (payload) => api.post('/community/connections', payload),
    onSuccess: () => {
      setConnectTarget(null);
      setConnectNote('');
      queryClient.invalidateQueries({ queryKey: ['community-directory'] });
      queryClient.invalidateQueries({ queryKey: ['community-connections'] });
      toast({ title: 'Connection request sent', type: 'success' });
    },
    onError: (err) => toast({ title: 'Request failed', description: getApiErrorMessage(err), type: 'error' }),
  });

  const respondConnMutation = useMutation({
    mutationFn: ({ id, action }) => api.patch(`/community/connections/${id}`, { action }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-connections'] });
      queryClient.invalidateQueries({ queryKey: ['community-directory'] });
      toast({ title: 'Connection updated', type: 'success' });
    },
  });

  const handlePublish = (e) => {
    e.preventDefault();
    if (!newPost.content.trim()) return;
    createPostMutation.mutate({
      postType: newPost.postType,
      title: newPost.title,
      content: newPost.content,
      companyName: newPost.companyName,
      visibility: newPost.visibility,
      tags: newPost.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    });
  };

  const posts = postsData?.items || [];
  const members = dirData?.items || [];
  const pendingIncoming = connections.filter(
    (c) => c.status === 'pending' && c.direction === 'incoming'
  );
  const acceptedConnections = connections.filter((c) => c.status === 'accepted');

  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden border border-[#D5C4A1]/20 bg-[#171613] text-[#E9E1D3]">
        <img
          src="/images/students-collab.jpg"
          alt="Students collaborating"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="relative z-10 p-7 sm:p-9 bg-gradient-to-r from-[#171613]/95 via-[#171613]/75 to-transparent flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
              ASCENDRA Student & Alumni Network
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#E9E1D3]">
              Campus Career Community & Mentorship
            </h1>
            <p className="text-sm text-[#C8BCA8]">
              Connect with incoming students, enrolled peers, and alumni mentors. Share interview
              reflections, milestones, and prep questions.
            </p>
          </div>
          {isAuthenticated && (
            <div className="flex items-center gap-3 text-xs">
              <Badge variant="amber">{acceptedConnections.length} Connections</Badge>
              {pendingIncoming.length > 0 && (
                <Badge variant="success">{pendingIncoming.length} Pending Requests</Badge>
              )}
            </div>
          )}
        </div>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'feed', label: 'Community Feed', icon: MessageCircle },
          { id: 'directory', label: 'Students & Alumni Directory', icon: Users },
          ...(isAuthenticated
            ? [{ id: 'network', label: `My Network (${connections.length})`, icon: Award }]
            : []),
        ]}
      />

      {activeTab === 'feed' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            {isAuthenticated && (
              <Card>
                <CardContent className="p-5">
                  <form onSubmit={handlePublish} className="space-y-3">
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      <Select
                        value={newPost.postType}
                        onChange={(e) => setNewPost((p) => ({ ...p, postType: e.target.value }))}
                        options={[
                          { value: 'update', label: 'Campus Update' },
                          { value: 'experience_share', label: 'Interview Reflection' },
                          { value: 'question', label: 'Ask Community' },
                          { value: 'achievement', label: 'Milestone / Offer' },
                          { value: 'mentorship_offer', label: 'Mentorship Offer' },
                        ]}
                      />
                      <Input
                        placeholder="Headline (optional)"
                        value={newPost.title}
                        onChange={(e) => setNewPost((p) => ({ ...p, title: e.target.value }))}
                      />
                      <Input
                        placeholder="Company tag (optional)"
                        value={newPost.companyName}
                        onChange={(e) => setNewPost((p) => ({ ...p, companyName: e.target.value }))}
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={newPost.content}
                      onChange={(e) => setNewPost((p) => ({ ...p, content: e.target.value }))}
                      placeholder="Share an update, preparation strategy, or question with students and alumni..."
                      className="w-full rounded-xl border border-[#82715D]/35 dark:border-[#D5C4A1]/20 bg-[#FFFDF8] dark:bg-[#171613]/90 p-3.5 text-sm text-[#171613] dark:text-[#E9E1D3] placeholder:text-[#82715D] focus:outline-none focus:border-[#D5C4A1]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Input
                        placeholder="Tags (comma-separated, e.g., DSA, System Design)"
                        value={newPost.tagsText}
                        onChange={(e) => setNewPost((p) => ({ ...p, tagsText: e.target.value }))}
                        className="max-w-xs h-9 text-xs"
                      />
                      <Button type="submit" size="sm" loading={createPostMutation.isPending}>
                        <Send className="h-3.5 w-3.5" /> Publish Post
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            <div className="flex flex-wrap gap-3">
              <Input
                placeholder="Search discussions, tags, or companies..."
                leftIcon={Search}
                value={postSearch}
                onChange={(e) => setPostSearch(e.target.value)}
                className="sm:max-w-xs"
              />
              <Select
                value={postTypeFilter}
                onChange={(e) => setPostTypeFilter(e.target.value)}
                className="sm:max-w-xs"
                options={[
                  { value: 'all', label: 'All post types' },
                  { value: 'update', label: 'Campus Updates' },
                  { value: 'experience_share', label: 'Interview Reflections' },
                  { value: 'mentorship_offer', label: 'Mentorship Offers' },
                  { value: 'question', label: 'Questions' },
                  { value: 'achievement', label: 'Achievements' },
                ]}
              />
            </div>

            {loadingPosts ? (
              <SkeletonCard />
            ) : posts.length === 0 ? (
              <EmptyState
                title="No community posts yet"
                description="Be the first student or alumnus to share a reflection, question, or mentorship note."
              />
            ) : (
              posts.map((post) => (
                <Card key={post.id}>
                  <CardContent className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#302B25] border border-[#D5C4A1]/30 font-bold text-[#D5C4A1]">
                          {post.author?.name?.[0]?.toUpperCase() || 'A'}
                        </span>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {isAuthenticated && post.author?.id ? (
                              <Link
                                to={`/profile/${post.author.id}`}
                                className="font-bold text-sm hover:text-[#D5C4A1]"
                              >
                                {post.author.name}
                              </Link>
                            ) : (
                              <span className="font-bold text-sm">{post.author?.name}</span>
                            )}
                            <Badge variant="amber">
                              {CATEGORY_LABELS[post.author?.userCategory || post.author?.role] ||
                                'Member'}
                            </Badge>
                          </div>
                          <p className="text-xs text-[#82715D]">
                            {post.author?.headline || post.college?.name || 'ASCENDRA Community'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral">{post.postType.replace('_', ' ')}</Badge>
                        {post.isOwner && (
                          <button
                            type="button"
                            onClick={() => deletePostMutation.mutate(post.id)}
                            aria-label="Delete post"
                            className="p-1.5 text-[#82715D] hover:text-[#E07D75]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {post.title && <h3 className="font-editorial text-lg font-semibold">{post.title}</h3>}
                    <p className="text-sm text-[#3E362C] dark:text-[#E9E1D3]/90 whitespace-pre-line leading-relaxed">
                      {post.content}
                    </p>

                    {(post.companyName || post.tags?.length > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {post.companyName && <Badge variant="primary">{post.companyName}</Badge>}
                        {post.tags?.map((t) => (
                          <Badge key={t} variant="neutral">
                            #{t}
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="pt-3 border-t border-[#82715D]/15 dark:border-[#D5C4A1]/10 flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        disabled={!isAuthenticated}
                        onClick={() => likeMutation.mutate(post.id)}
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          post.hasLiked ? 'text-[#D5C4A1]' : 'text-[#82715D] hover:text-[#D5C4A1]'
                        }`}
                      >
                        <Heart className="h-4 w-4" /> {post.likesCount} Likes
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPostId((prev) => (prev === post.id ? null : post.id))
                        }
                        className="inline-flex items-center gap-1.5 font-semibold text-[#82715D] hover:text-[#D5C4A1]"
                      >
                        <MessageCircle className="h-4 w-4" /> {post.commentCount} Comments
                      </button>
                    </div>

                    {expandedPostId === post.id && (
                      <div className="pt-3 space-y-3 border-t border-[#82715D]/10 dark:border-[#D5C4A1]/10">
                        {comments.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl bg-[#EAE1D0]/40 dark:bg-[#171613]/70 p-3 text-xs space-y-1"
                          >
                            <p className="font-bold">{c.author?.name || 'Member'}</p>
                            <p className="text-[#5A4D3E] dark:text-[#C8BCA8]">{c.content}</p>
                          </div>
                        ))}
                        {isAuthenticated && (
                          <div className="flex gap-2">
                            <Input
                              placeholder="Write a helpful comment..."
                              value={commentInput}
                              onChange={(e) => setCommentInput(e.target.value)}
                              className="h-9 text-xs"
                            />
                            <Button
                              size="sm"
                              onClick={() =>
                                commentInput.trim() &&
                                commentMutation.mutate({ id: post.id, content: commentInput })
                              }
                            >
                              Reply
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <Card>
              <CardContent className="p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#D5C4A1]">
                  Community Highlights
                </p>
                <p className="text-sm text-[#5A4D3E] dark:text-[#C8BCA8] leading-relaxed">
                  Private contact details stay protected by each student&apos;s privacy preferences.
                  Send a connection or mentorship request before messaging.
                </p>
                {!isAuthenticated && (
                  <Link to="/register" className="block pt-1">
                    <Button className="w-full" variant="amber">
                      Join ASCENDRA to Post
                    </Button>
                  </Link>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'directory' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center gap-3">
              <Input
                placeholder="Search students & alumni by name, skill, company, or branch..."
                leftIcon={Search}
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="flex-1 min-w-[220px]"
              />
              <Select
                value={dirCategory}
                onChange={(e) => setDirCategory(e.target.value)}
                className="sm:w-52"
                options={[
                  { value: 'all', label: 'All member categories' },
                  { value: 'incoming_student', label: 'Incoming Students' },
                  { value: 'current_student', label: 'Current Students' },
                  { value: 'alumni', label: 'Alumni' },
                ]}
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-[#D5C4A1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={dirMentorsOnly}
                  onChange={(e) => setDirMentorsOnly(e.target.checked)}
                />
                Open to Mentor only
              </label>
            </CardContent>
          </Card>

          {loadingDir ? (
            <SkeletonCard />
          ) : members.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No matching members found"
              description="Adjust your filters to browse incoming students, current students, and alumni."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {members.map((m) => (
                <Card key={m.id} className="flex flex-col justify-between">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#302B25] border border-[#D5C4A1]/30 font-bold text-[#D5C4A1]">
                          {m.name?.[0]?.toUpperCase() || 'A'}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm truncate">{m.name}</h3>
                          <p className="text-xs text-[#82715D] truncate">
                            {m.college?.name || m.location || 'Exploring Universities'}
                          </p>
                        </div>
                      </div>
                      <Badge variant="amber">
                        {CATEGORY_LABELS[m.userCategory || m.role] || 'Student'}
                      </Badge>
                    </div>

                    <p className="text-xs text-[#5A4D3E] dark:text-[#C8BCA8] line-clamp-2">
                      {m.headline || m.department || 'Member on ASCENDRA'}
                    </p>

                    {m.isOpenToMentor && (
                      <Badge variant="success">Open to Mentor Students</Badge>
                    )}

                    {m.skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {m.skills.slice(0, 4).map((sk) => (
                          <Badge key={sk} variant="neutral">
                            {sk}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                  <div className="px-5 pb-5 flex items-center justify-between gap-2">
                    {isAuthenticated ? (
                      <Link to={`/profile/${m.id}`} className="text-xs font-semibold text-[#D5C4A1] hover:underline">
                        View Full Profile
                      </Link>
                    ) : (
                      <span className="text-[11px] text-[#82715D]">Sign in to view profile</span>
                    )}
                    {isAuthenticated && m.connectionStatus === 'none' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setConnectTarget(m);
                          setIsMentorshipReq(Boolean(m.isOpenToMentor));
                        }}
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Connect
                      </Button>
                    )}
                    {m.connectionStatus === 'pending' && <Badge variant="neutral">Pending</Badge>}
                    {m.connectionStatus === 'accepted' && <Badge variant="success">Connected</Badge>}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'network' && isAuthenticated && (
        <div className="space-y-6">
          {pendingIncoming.length > 0 && (
            <Card>
              <CardContent className="p-5 space-y-3">
                <h2 className="font-editorial text-lg font-semibold">Incoming Connection Requests</h2>
                {pendingIncoming.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D5C4A1]/20 p-3"
                  >
                    <div>
                      <p className="text-sm font-bold">{c.peer?.name}</p>
                      <p className="text-xs text-[#82715D]">
                        {c.isMentorshipRequest ? 'Mentorship Request • ' : ''}
                        {c.note || c.peer?.headline}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => respondConnMutation.mutate({ id: c.id, action: 'accept' })}
                      >
                        <Check className="h-3.5 w-3.5" /> Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => respondConnMutation.mutate({ id: c.id, action: 'reject' })}
                      >
                        <X className="h-3.5 w-3.5" /> Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-5 space-y-3">
              <h2 className="font-editorial text-lg font-semibold">
                My Connections ({acceptedConnections.length})
              </h2>
              {acceptedConnections.length === 0 ? (
                <p className="text-sm text-[#82715D]">
                  Explore the Member Directory to connect with fellow students and alumni mentors.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {acceptedConnections.map((c) => (
                    <Link
                      key={c.id}
                      to={c.peer?.id ? `/profile/${c.peer.id}` : '#'}
                      className="rounded-xl border border-[#D5C4A1]/20 p-3.5 hover:border-[#D5C4A1]/50 transition-colors"
                    >
                      <p className="font-bold text-sm">{c.peer?.name}</p>
                      <p className="text-xs text-[#82715D]">
                        {c.peer?.currentCompany
                          ? `${c.peer.currentJobRole} at ${c.peer.currentCompany}`
                          : c.peer?.headline || c.peer?.role}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(connectTarget)}
        onClose={() => setConnectTarget(null)}
        title={`Connect with ${connectTarget?.name || ''}`}
      >
        <div className="space-y-4">
          {connectTarget?.isOpenToMentor && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isMentorshipReq}
                onChange={(e) => setIsMentorshipReq(e.target.checked)}
              />
              <span>Send as a mentorship guidance request</span>
            </label>
          )}
          <Input
            label="Add a short note (optional)"
            placeholder="Hi! Preparing for upcoming placement interviews and would love to connect."
            value={connectNote}
            onChange={(e) => setConnectNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConnectTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={connectMutation.isPending}
              onClick={() =>
                connectMutation.mutate({
                  recipientId: connectTarget.id,
                  isMentorshipRequest: isMentorshipReq,
                  note: connectNote,
                })
              }
            >
              Send Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
