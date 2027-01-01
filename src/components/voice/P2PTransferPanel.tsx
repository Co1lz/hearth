import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDriveUpload,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useVoiceStore } from '../../store/useVoiceStore';
import { p2pFileTransfer } from '../../services/p2pFileTransfer';
import { formatBytes } from '../../utils/format';

interface P2PTransferPanelProps {
  onClose: () => void;
}

export const P2PTransferPanel: React.FC<P2PTransferPanelProps> = ({ onClose }) => {
  const users = useAppStore((s) => s.users);
  const connectedPeers = useVoiceStore((s) => s.connectedPeers);
  const p2pTransfers = useVoiceStore((s) => s.p2pTransfers);

  const [targetPeerId, setTargetPeerId] = useState<string>(connectedPeers[0] || '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeTarget = targetPeerId || connectedPeers[0] || '';

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeTarget) return;
    for (const file of Array.from(files)) {
      await p2pFileTransfer.sendFile(activeTarget, file);
    }
  };

  return (
    <div className="w-80 border-l border-hearth-border bg-hearth-sidebar flex flex-col shrink-0 animate-fade-in">
      <div className="h-14 px-3.5 border-b border-hearth-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-hearth-muted flex items-center gap-1.5">
          <HardDriveUpload className="w-4 h-4 text-hearth-accent" />
          P2P File Drop (100 MB+)
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 space-y-3 border-b border-hearth-border">
        <p className="text-[11px] text-hearth-muted leading-relaxed">
          Streams 64 KB chunks directly peer-to-peer over WebRTC{' '}
          <code className="text-hearth-accent">RTCDataChannel</code> with automatic SHA-256
          integrity verification. Zero server upload limits.
        </p>

        {connectedPeers.length === 0 ? (
          <div className="p-3 rounded-xl bg-hearth-elevated border border-hearth-border text-xs text-hearth-muted">
            Waiting for another peer to join this voice room (open HEARTH in a second tab &amp;
            switch sandbox user, or join from another device in Cloud Mode).
          </div>
        ) : (
          <div className="space-y-2">
            <select
              value={activeTarget}
              onChange={(e) => setTargetPeerId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-hearth-input border border-hearth-border text-xs"
            >
              {connectedPeers.map((pid) => (
                <option key={pid} value={pid}>
                  Send to: {users[pid]?.displayName || pid}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 rounded-xl bg-hearth-accent hover:bg-hearth-accentHover text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <HardDriveUpload className="w-4 h-4" />
              Select File(s) for Direct P2P Send
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-hearth-muted">
          Transfers ({p2pTransfers.length})
        </div>
        {p2pTransfers.length === 0 ? (
          <p className="text-xs text-hearth-muted">No P2P transfers yet.</p>
        ) : (
          p2pTransfers.map((tr) => {
            const pct =
              tr.fileSize > 0 ? Math.min(100, Math.round((tr.transferredBytes / tr.fileSize) * 100)) : 0;
            const peer = users[tr.peerId];

            return (
              <div
                key={tr.id}
                className="p-3 rounded-xl bg-hearth-elevated border border-hearth-border text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{tr.fileName}</div>
                    <div className="text-[10px] text-hearth-muted">
                      {tr.direction === 'send' ? 'To' : 'From'} {peer?.displayName || tr.peerId} •{' '}
                      {formatBytes(tr.fileSize)}
                    </div>
                  </div>
                  {tr.status === 'transferring' && (
                    <button
                      type="button"
                      onClick={() => p2pFileTransfer.cancelTransfer(tr.id, tr.peerId)}
                      title="Cancel transfer"
                      className="text-red-400 hover:text-red-300"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="h-1.5 rounded-full bg-hearth-input overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      tr.status === 'completed'
                        ? 'bg-emerald-500'
                        : tr.status === 'error' || tr.status === 'cancelled'
                        ? 'bg-red-500'
                        : 'bg-hearth-accent'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-hearth-muted capitalize">
                    {tr.status} ({pct}%)
                  </span>
                  {tr.verified && (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <ShieldCheck className="w-3 h-3" />
                      SHA-256 Verified
                    </span>
                  )}
                </div>

                {tr.error && <div className="text-[10px] text-red-400">{tr.error}</div>}

                {tr.status === 'completed' && tr.downloadUrl && (
                  <a
                    href={tr.downloadUrl}
                    download={tr.fileName}
                    className="w-full py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 font-medium inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save Verified File
                  </a>
                )}

                {tr.status === 'completed' && tr.direction === 'send' && (
                  <div className="text-[10px] text-emerald-400 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Delivered directly via WebRTC
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
