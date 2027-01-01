import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';

const REPORT_REASONS = [
  'Phishing / Scam link',
  'Harassment or hate speech',
  'Spam or raid behavior',
  'Unsolicited explicit or malicious media',
  'Other rule violation',
];

export const ReportModal: React.FC = () => {
  const reportDraft = useUIStore((s) => s.reportDraft);
  const setReportDraft = useUIStore((s) => s.setReportDraft);
  const showToast = useUIStore((s) => s.showToast);

  const users = useAppStore((s) => s.users);
  const submitReport = useAppStore((s) => s.submitReport);

  const [category, setCategory] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');

  if (!reportDraft) return null;

  const target = users[reportDraft.targetUserId];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = details.trim() ? `${category} — ${details.trim()}` : category;
    await submitReport({
      serverId: reportDraft.serverId,
      targetUserId: reportDraft.targetUserId,
      messageId: reportDraft.messageId,
      messageSnippet: reportDraft.messageSnippet,
      reason,
    });
    showToast('Report submitted to the Server Mod Queue.', 'success');
    setReportDraft(null);
    setDetails('');
  };

  return (
    <div
      onClick={() => setReportDraft(null)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between">
          <div className="font-bold text-sm flex items-center gap-2 text-amber-400">
            <Flag className="w-4 h-4" />
            Report to Server Mod Queue
          </div>
          <button
            type="button"
            onClick={() => setReportDraft(null)}
            className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-xs text-hearth-muted">
            Reporting <strong className="text-hearth-text">{target?.displayName || 'user'}</strong>
          </div>

          {reportDraft.messageSnippet && (
            <div className="p-3 rounded-xl bg-hearth-input border border-hearth-border text-xs italic text-hearth-muted">
              &ldquo;{reportDraft.messageSnippet}&rdquo;
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-hearth-muted">Reason</label>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition ${
                    category === r
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-hearth-border bg-hearth-input'
                  }`}
                >
                  <input
                    type="radio"
                    name="reason"
                    checked={category === r}
                    onChange={() => setCategory(r)}
                    className="accent-amber-500"
                  />
                  {r}
                </label>
              ))}
            </div>
          </div>

          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={2}
            placeholder="Optional context for moderators..."
            className="w-full px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs"
          />

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition"
          >
            Submit Report
          </button>
        </form>
      </div>
    </div>
  );
};
