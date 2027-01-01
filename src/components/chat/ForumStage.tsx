import React, { useMemo, useState } from 'react';
import {
  ArrowBigUp,
  MessageSquare,
  MessageSquarePlus,
  Pin,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type { Channel, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { Avatar } from '../common/Avatar';
import { formatTime } from '../../utils/format';
import { ThreadDrawer } from './ThreadDrawer';

const FORUM_TAGS = ['Question', 'Showcase', 'Idea', 'Guide', 'Bug', 'Security'];

interface ForumStageProps {
  server: Server;
  channel: Channel;
}

export const ForumStage: React.FC<ForumStageProps> = ({ server, channel }) => {
  const forumPosts = useAppStore((s) => s.forumPosts);
  const messagesByThread = useAppStore((s) => s.messagesByThread);
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const createForumPost = useAppStore((s) => s.createForumPost);
  const toggleForumUpvote = useAppStore((s) => s.toggleForumUpvote);
  const showToast = useUIStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'recent' | 'top'>('recent');
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<string[]>(['Idea']);

  const posts = useMemo(() => {
    return forumPosts
      .filter((p) => p.channelId === channel.id)
      .filter((p) => !selectedTag || p.tags.includes(selectedTag))
      .filter((p) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortBy === 'top') return b.upvoteUserIds.length - a.upvoteUserIds.length;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [forumPosts, channel.id, selectedTag, query, sortBy]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const post = await createForumPost({
      serverId: server.id,
      channelId: channel.id,
      title,
      body,
      tags,
    });
    if (post) {
      setTitle('');
      setBody('');
      setTags(['Idea']);
      setComposerOpen(false);
      setActiveThreadId(post.threadId);
      showToast('Published forum post!', 'success');
    }
  };

  return (
    <div className="flex-1 flex min-w-0 h-full bg-hearth-stage">
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Header */}
        <header className="h-14 px-4 border-b border-hearth-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="font-bold text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-hearth-accent shrink-0" />
              <span className="truncate">{channel.name}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-accentSoft text-hearth-accent font-semibold">
                Forum
              </span>
            </div>
            {channel.topic && <div className="text-[11px] text-hearth-muted truncate">{channel.topic}</div>}
          </div>

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold shrink-0 transition"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New Post
          </button>
        </header>

        {/* Search & Tag Filters */}
        <div className="px-4 py-3 border-b border-hearth-border space-y-2.5 shrink-0 bg-hearth-sidebar/40">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-hearth-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search forum discussions..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
              />
            </div>
            <div className="flex items-center gap-1 bg-hearth-input border border-hearth-border rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSortBy('recent')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  sortBy === 'recent' ? 'bg-hearth-active text-hearth-text font-medium' : 'text-hearth-muted'
                }`}
              >
                Recent
              </button>
              <button
                type="button"
                onClick={() => setSortBy('top')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  sortBy === 'top' ? 'bg-hearth-active text-hearth-text font-medium' : 'text-hearth-muted'
                }`}
              >
                Top Voted
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className={`text-[11px] px-2.5 py-0.5 rounded-full border transition ${
                selectedTag === null
                  ? 'border-hearth-accent bg-hearth-accentSoft text-hearth-text font-medium'
                  : 'border-hearth-border text-hearth-muted hover:text-hearth-text'
              }`}
            >
              All Topics
            </button>
            {FORUM_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTag((cur) => (cur === t ? null : t))}
                className={`text-[11px] px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 transition ${
                  selectedTag === t
                    ? 'border-hearth-accent bg-hearth-accentSoft text-hearth-text font-medium'
                    : 'border-hearth-border text-hearth-muted hover:text-hearth-text'
                }`}
              >
                <Tag className="w-2.5 h-2.5" />
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* New Post Form */}
        {composerOpen && (
          <form
            onSubmit={handleCreatePost}
            className="mx-4 mt-4 p-4 rounded-2xl bg-hearth-elevated border border-hearth-accent/50 space-y-3 animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Start a New Forum Thread</span>
              <button type="button" onClick={() => setComposerOpen(false)} className="text-hearth-muted hover:text-hearth-text">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Post title..."
              required
              className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-sm font-semibold focus:outline-none focus:border-hearth-accent"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              placeholder="Describe your idea, showcase, or question..."
              required
              className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs focus:outline-none focus:border-hearth-accent"
            />
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {FORUM_TAGS.map((t) => {
                  const active = tags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setTags((prev) => (active ? prev.filter((x) => x !== t) : [...prev, t]))
                      }
                      className={`text-[11px] px-2.5 py-0.5 rounded-full border ${
                        active
                          ? 'border-hearth-accent bg-hearth-accentSoft text-hearth-text'
                          : 'border-hearth-border text-hearth-muted'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold"
              >
                Publish Post
              </button>
            </div>
          </form>
        )}

        {/* Forum Post Cards */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {posts.length === 0 ? (
            <div className="text-center py-12 text-xs text-hearth-muted">
              No forum posts match your filters yet. Click &ldquo;New Post&rdquo; to start one!
            </div>
          ) : (
            posts.map((post) => {
              const author = users[post.authorId];
              const upvoted = currentUserId ? post.upvoteUserIds.includes(currentUserId) : false;
              const replies = (messagesByThread[post.threadId] ?? []).length;
              const isOpen = activeThreadId === post.threadId;

              return (
                <div
                  key={post.id}
                  onClick={() => setActiveThreadId(post.threadId)}
                  className={`p-4 rounded-2xl border cursor-pointer transition flex gap-3 ${
                    isOpen
                      ? 'bg-hearth-elevated border-hearth-accent shadow-glow'
                      : 'bg-hearth-elevated/70 border-hearth-border hover:border-hearth-accent/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleForumUpvote(post.id);
                    }}
                    className={`w-11 shrink-0 rounded-xl border flex flex-col items-center justify-center py-2 transition ${
                      upvoted
                        ? 'bg-hearth-accentSoft border-hearth-accent text-hearth-accent'
                        : 'bg-hearth-input border-hearth-border text-hearth-muted hover:text-hearth-text'
                    }`}
                  >
                    <ArrowBigUp className="w-5 h-5" />
                    <span className="text-xs font-bold">{post.upvoteUserIds.length}</span>
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {post.pinned && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-semibold">
                          <Pin className="w-2.5 h-2.5" />
                          Pinned
                        </span>
                      )}
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-input border border-hearth-border text-hearth-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <h3 className="font-bold text-sm text-hearth-text">{post.title}</h3>
                    <p className="text-xs text-hearth-muted line-clamp-2">{post.body}</p>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-hearth-faint">
                      <div className="flex items-center gap-2">
                        <Avatar user={author} size="xs" />
                        <span className="text-hearth-muted font-medium">{author?.displayName}</span>
                        <span>• {formatTime(post.createdAt)}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-hearth-muted">
                        <MessageSquare className="w-3.5 h-3.5" />
                        {replies} repl{replies === 1 ? 'y' : 'ies'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {activeThreadId && (
        <ThreadDrawer threadId={activeThreadId} server={server} onClose={() => setActiveThreadId(null)} />
      )}
    </div>
  );
};
