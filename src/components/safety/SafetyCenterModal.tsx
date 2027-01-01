import React from 'react';
import { EyeOff, Link2, Lock, ShieldCheck, UserX, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { AppleSwitch } from '../common/AppleSwitch';

export const SafetyCenterModal: React.FC = () => {
  const safetyPrefs = useAppStore((s) => s.safetyPrefs);
  const blockedUserIds = useAppStore((s) => s.blockedUserIds);
  const users = useAppStore((s) => s.users);
  const updateSafetyPrefs = useAppStore((s) => s.updateSafetyPrefs);
  const toggleBlockUser = useAppStore((s) => s.toggleBlockUser);
  const closeModal = useUIStore((s) => s.closeModal);
  const showToast = useUIStore((s) => s.showToast);

  const patchPref = async (patch: Partial<typeof safetyPrefs>) => {
    await updateSafetyPrefs({ ...safetyPrefs, ...patch });
    showToast('Safety preferences updated.', 'success');
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto apple-modal animate-fade-in"
      >
        <div className="px-6 py-4 border-b border-hearth-border flex items-center justify-between">
          <div className="font-semibold text-[15px] tracking-[-0.015em] flex items-center gap-2 text-[#30d158]">
            <ShieldCheck className="w-5 h-5" />
            Safety &amp; Privacy
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close Safety and Privacy"
            className="p-1.5 rounded-full text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* DM Privacy */}
          <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                Private Chats from Friends Only (Default ON)
              </div>
              <p className="text-[11px] text-hearth-muted">
                Prevents unsolicited messages from strangers outside your friends or shared
                communities.
              </p>
            </div>
            <AppleSwitch
              checked={safetyPrefs.dmsFromMutualsOnly}
              onChange={(v) => patchPref({ dmsFromMutualsOnly: v })}
              ariaLabel="DMs from friends and mutuals only"
            />
          </div>

          {/* Phishing Shield */}
          <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-hearth-accent" />
                Phishing &amp; External Link Shield
              </div>
              <p className="text-[11px] text-hearth-muted">
                Flags lookalike scams, Punycode homoglyphs, raw IPs, and shorteners, and asks for
                confirmation before opening any external URL.
              </p>
            </div>
            <AppleSwitch
              checked={safetyPrefs.phishingShieldEnabled}
              onChange={(v) => patchPref({ phishingShieldEnabled: v })}
              ariaLabel="Phishing and External Link Shield"
            />
          </div>

          {/* Media Spoiler Shield */}
          <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                  Media Spoiler Shield (Auto-Blur)
                </div>
                <p className="text-[11px] text-hearth-muted">
                  Auto-blur images &amp; attachments from non-friends until you click to reveal.
                </p>
              </div>
              <AppleSwitch
                checked={safetyPrefs.mediaSpoilerNonFriends}
                onChange={(v) => patchPref({ mediaSpoilerNonFriends: v })}
                ariaLabel="Media Spoiler Shield"
              />
            </div>

            <div className="space-y-1 pt-2 border-t border-hearth-border">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-hearth-muted">Also blur media from accounts newer than:</span>
                <span className="font-mono font-semibold">
                  {safetyPrefs.mediaSpoilerNewAccountsDays} day(s)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={safetyPrefs.mediaSpoilerNewAccountsDays}
                onChange={(e) =>
                  patchPref({ mediaSpoilerNewAccountsDays: Number(e.target.value) })
                }
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          {/* Blocked Users */}
          <div className="p-4 rounded-xl bg-hearth-input border border-hearth-border space-y-2.5">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <UserX className="w-3.5 h-3.5 text-red-400" />
              Blocked Users ({blockedUserIds.length})
            </div>
            {blockedUserIds.length === 0 ? (
              <p className="text-[11px] text-hearth-muted">
                You haven&apos;t blocked anyone. Blocking immediately hides all messages and DMs
                from that user.
              </p>
            ) : (
              <div className="space-y-1.5">
                {blockedUserIds.map((id) => {
                  const u = users[id];
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-hearth-elevated border border-hearth-border text-xs"
                    >
                      <span>{u?.displayName || id}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleBlockUser(id);
                          showToast(`Unblocked ${u?.displayName || id}.`, 'info');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-hearth-hover text-hearth-text hover:text-emerald-400"
                      >
                        Unblock
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
