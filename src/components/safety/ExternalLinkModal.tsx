import React from 'react';
import { AlertTriangle, ExternalLink, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { analyzeExternalLink } from '../../services/safetyEngine';
import { useUIStore } from '../../store/useUIStore';

export const ExternalLinkModal: React.FC = () => {
  const url = useUIStore((s) => s.pendingExternalUrl);
  const setPendingExternalUrl = useUIStore((s) => s.setPendingExternalUrl);

  if (!url) return null;

  const analysis = analyzeExternalLink(url);
  const isHigh = analysis.riskLevel === 'high';
  const isCaution = analysis.riskLevel === 'caution';

  return (
    <div
      onClick={() => setPendingExternalUrl(null)}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
      >
        <div
          className={`px-5 py-4 border-b border-hearth-border flex items-center justify-between ${
            isHigh
              ? 'bg-red-500/15 text-red-300'
              : isCaution
              ? 'bg-amber-500/15 text-amber-300'
              : 'bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <div className="font-bold text-sm flex items-center gap-2">
            {isHigh ? (
              <ShieldAlert className="w-5 h-5 text-red-400" />
            ) : isCaution ? (
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            )}
            {isHigh
              ? 'High-Risk Phishing Link Detected'
              : isCaution
              ? 'External Link Caution'
              : 'Leaving UrChat — External Link Shield'}
          </div>
          <button
            type="button"
            onClick={() => setPendingExternalUrl(null)}
            className="p-1 rounded-lg hover:bg-black/20"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-hearth-muted">
              Destination Domain
            </div>
            <div className="p-3 rounded-xl bg-hearth-input border border-hearth-border font-mono text-xs break-all">
              <div className="font-bold text-hearth-text mb-1">{analysis.hostname}</div>
              <div className="text-hearth-muted text-[11px]">{analysis.url}</div>
            </div>
          </div>

          {analysis.warnings.length > 0 ? (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 space-y-1.5">
              <div className="text-xs font-semibold text-red-400">Security Warnings:</div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-red-200">
                {analysis.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-hearth-muted">
              No obvious phishing indicators found, but always verify the domain before entering
              passwords or downloading files.
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPendingExternalUrl(null)}
              className="flex-1 py-2.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold transition"
            >
              Go Back Safely
            </button>
            <button
              type="button"
              onClick={() => {
                window.open(url, '_blank', 'noopener,noreferrer');
                setPendingExternalUrl(null);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition ${
                isHigh
                  ? 'border-red-500/40 text-red-400 hover:bg-red-500/15'
                  : 'border-hearth-border bg-hearth-input text-hearth-text hover:bg-hearth-hover'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Anyway
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
