import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, Lock, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { DmThread } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { computeSafetyFingerprint } from '../../services/cryptoE2EE';

interface E2EEVerifyModalProps {
  thread: DmThread;
}

export const E2EEVerifyModal: React.FC<E2EEVerifyModalProps> = ({ thread }) => {
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const rotateMyE2EEKeys = useAppStore((s) => s.rotateMyE2EEKeys);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const me = currentUserId ? users[currentUserId] : undefined;
  const peerId = thread.participantIds.find((id) => id !== currentUserId);
  const peer = peerId ? users[peerId] : undefined;

  const [fingerprint, setFingerprint] = useState('Computing SHA-256 safety number...');

  useEffect(() => {
    let active = true;
    computeSafetyFingerprint(me?.publicKeyJwk, peer?.publicKeyJwk).then((fp) => {
      if (active) setFingerprint(fp);
    });
    return () => {
      active = false;
    };
  }, [me?.publicKeyJwk, peer?.publicKeyJwk]);

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-modal overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-hearth-border flex items-center justify-between bg-emerald-500/10">
          <div className="font-bold text-sm flex items-center gap-2 text-emerald-400">
            <KeyRound className="w-4 h-4" />
            Verify E2EE Safety Number
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1 rounded-lg text-hearth-muted hover:text-hearth-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-xs text-hearth-muted leading-relaxed">
            Compare this 30-digit safety number with{' '}
            <strong className="text-hearth-text">{peer?.displayName || 'your contact'}</strong>{' '}
            over voice or in person. If the digits match, your <strong>ECDH P-256 + AES-GCM 256</strong>{' '}
            channel is mathematically free of third-party interception.
          </div>

          <div className="p-4 rounded-2xl bg-hearth-input border border-emerald-500/30 text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
              <Lock className="w-3.5 h-3.5" />
              Shared Key Fingerprint
            </div>
            <div className="font-mono text-lg tracking-widest font-bold text-hearth-text select-all leading-relaxed">
              {fingerprint}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-hearth-input border border-hearth-border">
              <div className="text-hearth-muted">Your Key</div>
              <div className="font-mono text-emerald-400 mt-0.5">
                {me?.publicKeyJwk ? 'P-256 Ready' : 'Not Generated'}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-hearth-input border border-hearth-border">
              <div className="text-hearth-muted">{peer?.displayName || 'Peer'}&apos;s Key</div>
              <div className="font-mono text-emerald-400 mt-0.5">
                {peer?.publicKeyJwk ? 'P-256 Published' : 'Pending'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(fingerprint).catch(() => undefined);
                showToast('Copied E2EE safety number!', 'success');
              }}
              className="flex-1 py-2 rounded-xl bg-hearth-accent text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Number
            </button>
            <button
              type="button"
              onClick={async () => {
                await rotateMyE2EEKeys();
                showToast('Generated new ECDH P-256 identity keypair.', 'info');
              }}
              className="px-3 py-2 rounded-xl bg-hearth-input border border-hearth-border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-hearth-hover"
              title="Rotate my ECDH keypair"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Rotate Key
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-emerald-400 pt-1">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            Private keys never leave your browser&apos;s Web Crypto sandbox.
          </div>
        </div>
      </div>
    </div>
  );
};
