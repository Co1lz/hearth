import React, { useMemo, useState } from 'react';
import { FileText, Pin, Search, X } from 'lucide-react';
import type { Message } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { formatTime } from '../../utils/format';

interface SearchDrawerProps {
  messages: Message[];
  onClose: () => void;
}

export const SearchDrawer: React.FC<SearchDrawerProps> = ({ messages, onClose }) => {
  const users = useAppStore((s) => s.users);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const raw = query.trim();
    if (!raw) return messages.slice(-25).reverse();

    const tokens = raw.split(/\s+/);
    let fromFilter = '';
    let hasFile = false;
    let pinnedOnly = false;
    const textTerms: string[] = [];

    for (const tok of tokens) {
      if (tok.toLowerCase().startsWith('from:')) {
        fromFilter = tok.slice(5).toLowerCase();
      } else if (tok.toLowerCase() === 'has:file') {
        hasFile = true;
      } else if (tok.toLowerCase() === 'pinned:true') {
        pinnedOnly = true;
      } else {
        textTerms.push(tok.toLowerCase());
      }
    }

    return messages
      .filter((msg) => {
        if (hasFile && msg.attachments.length === 0) return false;
        if (pinnedOnly && !msg.pinned) return false;
        if (fromFilter) {
          const author = users[msg.authorId];
          const hay = `${author?.username ?? ''} ${author?.displayName ?? ''}`.toLowerCase();
          if (!hay.includes(fromFilter)) return false;
        }
        if (textTerms.length > 0) {
          const lower = msg.content.toLowerCase();
          if (!textTerms.every((t) => lower.includes(t))) return false;
        }
        return true;
      })
      .reverse();
  }, [query, messages, users]);

  const appendFilter = (filter: string) => {
    if (!query.includes(filter)) {
      setQuery((q) => (q ? `${q} ${filter}` : filter));
    }
  };

  return (
    <div className="w-80 border-l border-hearth-border bg-hearth-sidebar flex flex-col shrink-0 animate-fade-in">
      <div className="p-3 border-b border-hearth-border space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" />
            Channel Search
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search text, from:maya, has:file, pinned:true"
          autoFocus
          className="w-full px-3 py-1.5 rounded-lg bg-hearth-input border border-hearth-border text-xs text-hearth-text focus:outline-none focus:border-hearth-accent"
        />

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => appendFilter('from:')}
            className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-elevated border border-hearth-border text-hearth-muted hover:text-hearth-text"
          >
            from:user
          </button>
          <button
            type="button"
            onClick={() => appendFilter('has:file')}
            className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-elevated border border-hearth-border text-hearth-muted hover:text-hearth-text inline-flex items-center gap-1"
          >
            <FileText className="w-2.5 h-2.5" />
            has:file
          </button>
          <button
            type="button"
            onClick={() => appendFilter('pinned:true')}
            className="text-[10px] px-2 py-0.5 rounded-full bg-hearth-elevated border border-hearth-border text-hearth-muted hover:text-hearth-text inline-flex items-center gap-1"
          >
            <Pin className="w-2.5 h-2.5" />
            pinned:true
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <div className="text-[11px] text-hearth-muted">{results.length} matching message(s)</div>
        {results.map((msg) => {
          const author = users[msg.authorId];
          return (
            <div
              key={msg.id}
              className="p-2.5 rounded-xl bg-hearth-elevated border border-hearth-border text-xs space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-hearth-text">
                  {author?.displayName || msg.authorId}
                </span>
                <span className="text-[10px] text-hearth-faint">{formatTime(msg.createdAt)}</span>
              </div>
              <p className="text-hearth-muted line-clamp-3 break-words">
                {msg.isEncrypted ? '[End-to-End Encrypted Message]' : msg.content || '[Attachment]'}
              </p>
              {msg.attachments.length > 0 && (
                <div className="text-[10px] text-hearth-accent">
                  📎 {msg.attachments.length} attachment(s)
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
