import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  EyeOff,
  Lock,
  Mic,
  Paperclip,
  Plus,
  Send,
  Smile,
  Square,
  Timer,
  X,
} from 'lucide-react';
import type { Channel, CustomEmoji, Message, MessageAttachment, Server } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { useUIStore } from '../../store/useUIStore';
import { evaluateAutoMod } from '../../services/safetyEngine';
import { hasPermission, isMemberTimedOut } from '../../utils/permissions';
import { formatBytes, formatRemainingMs, uid } from '../../utils/format';

const STANDARD_EMOJIS = ['🔥', '❤️', '😂', '🚀', '🛡️', '⚡', '🎉', '👀', '👏', '🔐', '🎧', '✨'];

const SLASH_COMMANDS = [
  { cmd: '/poll', desc: 'Create a poll' },
  { cmd: '/shrug', desc: 'Send ¯\\_(ツ)_/¯' },
  { cmd: '/roll', desc: 'Roll a dice (/roll 20)' },
  { cmd: '/coin', desc: 'Flip a coin' },
  { cmd: '/spoiler', desc: 'Send hidden ||spoiler|| text' },
];

interface MessageComposerProps {
  channelId: string;
  channel?: Channel;
  server?: Server;
  isDm?: boolean;
  e2eeActive?: boolean;
  placeholder: string;
  customEmojis: CustomEmoji[];
  replyTo: Message | null;
  onClearReply: () => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  channelId,
  channel,
  server,
  isDm = false,
  e2eeActive = false,
  placeholder,
  customEmojis,
  replyTo,
  onClearReply,
}) => {
  const users = useAppStore((s) => s.users);
  const members = useAppStore((s) => s.members);
  const roles = useAppStore((s) => s.roles);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const automodByServer = useAppStore((s) => s.automodByServer);
  const lastSentByChannel = useAppStore((s) => s.lastSentByChannel);
  const sendMessage = useAppStore((s) => s.sendMessage);
  const broadcastTyping = useAppStore((s) => s.broadcastTyping);
  const submitReport = useAppStore((s) => s.submitReport);
  const showToast = useUIStore((s) => s.showToast);

  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const recordTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const isMod = hasPermission(server, currentUserId ?? undefined, 'moderate_members', members, roles);
  const myMember = server
    ? members.find((m) => m.serverId === server.id && m.userId === currentUserId)
    : undefined;
  const timedOut = isMemberTimedOut(myMember);
  const timeoutRemMs = myMember?.timeoutUntil
    ? Math.max(0, new Date(myMember.timeoutUntil).getTime() - nowTick)
    : 0;

  const slowmodeSecs = !isDm && !isMod ? channel?.slowmodeSeconds ?? 0 : 0;
  const lastSent = lastSentByChannel[channelId] ?? 0;
  const slowmodeRemMs =
    slowmodeSecs > 0 ? Math.max(0, lastSent + slowmodeSecs * 1000 - nowTick) : 0;

  useEffect(() => {
    if (slowmodeRemMs <= 0 && timeoutRemMs <= 0) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [slowmodeRemMs, timeoutRemMs]);

  const matchingSlash =
    text.startsWith('/') && !text.includes(' ')
      ? SLASH_COMMANDS.filter((c) => c.cmd.startsWith(text.toLowerCase()))
      : [];

  const readFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      if (file.size > 8 * 1024 * 1024) {
        showToast(`${file.name} is over 8 MB — use Voice Room → P2P Drop for large files!`, 'info');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev,
            {
              id: uid('att'),
              name: file.name,
              type: file.type || 'application/octet-stream',
              size: file.size,
              url: reader.result as string,
              isSpoiler: false,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleTyping = (val: string) => {
    setText(val);
    setErrorMsg(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 144)}px`;
    }
    broadcastTyping(channelId, val.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => broadcastTyping(channelId, false), 2800);
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || validOpts.length < 2) return;
    await sendMessage({
      channelId,
      serverId: server?.id,
      content: '',
      poll: {
        question: pollQuestion.trim(),
        multiSelect: false,
        options: validOpts.map((o) => ({ id: uid('opt'), text: o, voterIds: [] })),
      },
      isDm,
    });
    setPollOpen(false);
    setPollQuestion('');
    setPollOptions(['', '']);
  };

  const startVoiceRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Voice recording is not supported in this browser.', 'danger');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSecs(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const durationSeconds = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            const waveform = Array.from({ length: 18 }, () => 25 + Math.floor(Math.random() * 70));
            await sendMessage({
              channelId,
              serverId: server?.id,
              content: '',
              voiceNote: { audioUrl: reader.result, durationSeconds, waveform },
              replyToId: replyTo?.id ?? null,
              isDm,
            });
            onClearReply();
            showToast('Audio clip sent!', 'success');
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSecs((s) => s + 1);
      }, 1000);
    } catch {
      showToast('Microphone permission denied — enable mic access to record audio clips.', 'danger');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    setRecordSecs(0);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    let trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    if (!currentUserId) return;

    if (trimmed.startsWith('/')) {
      const [cmd, ...rest] = trimmed.split(' ');
      const arg = rest.join(' ').trim();
      const lower = cmd.toLowerCase();
      if (lower === '/poll') {
        setPollOpen(true);
        setText('');
        return;
      }
      if (lower === '/shrug') trimmed = `${arg ? `${arg} ` : ''}¯\\_(ツ)_/¯`;
      else if (lower === '/spoiler' && arg) trimmed = `||${arg}||`;
      else if (lower === '/roll') {
        const sides = Math.max(2, parseInt(arg, 10) || 100);
        trimmed = `🎲 Rolled **${1 + Math.floor(Math.random() * sides)}** (1–${sides})`;
      } else if (lower === '/coin') {
        trimmed = `🪙 Flipped **${Math.random() < 0.5 ? 'Heads' : 'Tails'}**`;
      }
    }

    if (timedOut) {
      setErrorMsg(`You are timed out for ${formatRemainingMs(timeoutRemMs)}.`);
      return;
    }
    if (slowmodeRemMs > 0) {
      setErrorMsg(`Cooldown active: wait ${formatRemainingMs(slowmodeRemMs)}.`);
      return;
    }

    if (!isDm && server) {
      const verdict = evaluateAutoMod(trimmed, currentUserId, channelId, automodByServer[server.id], isMod);
      if (verdict.flagged && verdict.reason) {
        if (!verdict.allowed) {
          setErrorMsg(verdict.reason);
          return;
        }
        await submitReport({
          serverId: server.id,
          targetUserId: currentUserId,
          messageSnippet: trimmed.slice(0, 140),
          reason: `Chat Guard Flag: ${verdict.reason}`,
        });
      }
    }

    await sendMessage({
      channelId,
      serverId: server?.id,
      content: trimmed,
      attachments,
      replyToId: replyTo?.id ?? null,
      isDm,
    });

    setText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setAttachments([]);
    setErrorMsg(null);
    onClearReply();
    broadcastTyping(channelId, false);
    setNowTick(Date.now());
  };

  const replyAuthor = replyTo ? users[replyTo.authorId] : undefined;

  return (
    <div
      className={`px-2.5 sm:px-4 safe-bottom pt-1 shrink-0 transition max-w-5xl mx-auto w-full ${
        dragging ? 'ring-2 ring-hearth-accent bg-hearth-accentSoft/20 rounded-xl' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) readFiles(e.dataTransfer.files);
      }}
    >
      {matchingSlash.length > 0 && (
        <div className="mb-2 p-1.5 rounded-2xl bg-hearth-elevated border border-hearth-border shadow-2xl space-y-0.5 animate-fade-in">
          {matchingSlash.map((item) => (
            <button
              key={item.cmd}
              type="button"
              onClick={() => {
                if (item.cmd === '/poll') {
                  setPollOpen(true);
                  setText('');
                } else {
                  setText(`${item.cmd} `);
                }
              }}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-hearth-hover text-xs text-left"
            >
              <span className="font-mono font-bold text-hearth-accent">{item.cmd}</span>
              <span className="text-hearth-muted">{item.desc}</span>
            </button>
          ))}
        </div>
      )}

      {pollOpen && (
        <form
          onSubmit={handleCreatePoll}
          className="mb-2 p-4 rounded-2xl bg-hearth-elevated border border-hearth-accent/50 shadow-xl space-y-2.5 animate-fade-in"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-hearth-accent" />
              Create Poll
            </span>
            <button type="button" onClick={() => setPollOpen(false)} className="text-hearth-muted hover:text-hearth-text">
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Ask a question..."
            required
            className="w-full px-3 py-1.5 rounded-xl bg-hearth-input border border-hearth-border text-xs font-semibold"
          />
          <div className="space-y-1.5">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex gap-1.5">
                <input
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={`Option ${idx + 1}`}
                  required={idx < 2}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-hearth-input border border-hearth-border text-xs"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((p) => p.filter((_, i) => i !== idx))}
                    className="p-1.5 text-hearth-muted hover:text-red-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            {pollOptions.length < 5 ? (
              <button
                type="button"
                onClick={() => setPollOptions((p) => [...p, ''])}
                className="text-xs text-hearth-accent inline-flex items-center gap-1 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Option
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-hearth-accent text-white text-xs font-semibold"
            >
              Post Poll
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="mb-2 px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs flex items-center justify-between gap-2 animate-fade-in">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {replyTo && (
        <div className="mb-1.5 px-3 py-1.5 rounded-t-xl bg-hearth-elevated border border-b-0 border-hearth-border flex items-center justify-between text-xs text-hearth-muted">
          <span className="truncate">
            Replying to <strong className="text-hearth-text">{replyAuthor?.displayName}</strong>:{' '}
            {replyTo.content || '[Attachment]'}
          </span>
          <button type="button" onClick={onClearReply} className="p-0.5 rounded hover:bg-hearth-hover">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2 p-2 rounded-xl bg-hearth-elevated border border-hearth-border">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-hearth-input border border-hearth-border text-xs"
            >
              {att.type.startsWith('image/') && (
                <img src={att.url} alt={att.name} className="w-8 h-8 rounded object-cover" />
              )}
              <div className="max-w-[140px]">
                <div className="truncate font-medium">{att.name}</div>
                <div className="text-[10px] text-hearth-muted">{formatBytes(att.size)}</div>
              </div>
              <button
                type="button"
                title={att.isSpoiler ? 'Remove spoiler' : 'Mark as spoiler'}
                onClick={() =>
                  setAttachments((prev) =>
                    prev.map((a) => (a.id === att.id ? { ...a, isSpoiler: !a.isSpoiler } : a))
                  )
                }
                className={`p-1 rounded ${att.isSpoiler ? 'bg-amber-500/20 text-amber-400' : 'text-hearth-muted'}`}
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                className="p-1 rounded text-hearth-muted hover:text-red-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Clean Apple Pill Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative rounded-[22px] bg-hearth-input border border-hearth-border focus-within:border-hearth-accent/70 focus-within:ring-2 focus-within:ring-hearth-accent/20 transition flex items-end gap-1.5 px-2.5 py-1.5 shadow-sm"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) readFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Attach image or file"
          className="p-2 rounded-xl text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover transition shrink-0"
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setPollOpen((v) => !v)}
          title="Create Poll"
          className={`p-2 rounded-xl transition shrink-0 ${
            pollOpen ? 'bg-hearth-accentSoft text-hearth-accent' : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
        </button>

        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => handleTyping(e.target.value)}
          disabled={timedOut}
          rows={1}
          placeholder={
            timedOut
              ? `Timed out for ${formatRemainingMs(timeoutRemMs)}`
              : dragging
              ? 'Drop files to attach...'
              : placeholder
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          className="flex-1 bg-transparent text-sm text-hearth-text placeholder:text-hearth-faint focus:outline-none resize-none max-h-36 py-1.5"
        />

        {e2eeActive && (
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[11px] font-medium shrink-0 mb-0.5">
            <Lock className="w-3 h-3" />
            E2EE
          </span>
        )}

        {slowmodeRemMs > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 text-[11px] font-mono shrink-0 mb-0.5">
            <Timer className="w-3 h-3" />
            {formatRemainingMs(slowmodeRemMs)}
          </span>
        )}

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            title="Emoji"
            className="p-2 rounded-xl text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover transition"
          >
            <Smile className="w-4 h-4" />
          </button>

          {emojiOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-64 p-3 rounded-2xl bg-hearth-elevated border border-hearth-border shadow-2xl z-30 space-y-2.5 animate-fade-in">
              <div className="grid grid-cols-6 gap-1">
                {STANDARD_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      setText((prev) => `${prev}${em}`);
                      setEmojiOpen(false);
                    }}
                    className="h-8 rounded-lg hover:bg-hearth-hover flex items-center justify-center text-base"
                  >
                    {em}
                  </button>
                ))}
              </div>
              {customEmojis.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-hearth-muted mb-1">
                    Custom Stickers
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {customEmojis.map((ce) => (
                      <button
                        key={ce.id}
                        type="button"
                        title={`:${ce.name}:`}
                        onClick={() => {
                          setText((prev) => `${prev} :${ce.name}: `);
                          setEmojiOpen(false);
                        }}
                        className="h-9 rounded-lg hover:bg-hearth-hover flex items-center justify-center"
                      >
                        <img src={ce.imageUrl} alt={ce.name} className="w-6 h-6 rounded" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={recording ? stopVoiceRecording : startVoiceRecording}
          disabled={timedOut}
          title={recording ? 'Stop & send audio clip' : 'Record audio clip'}
          aria-label={recording ? 'Stop and send audio clip' : 'Record audio clip'}
          className={`p-2 rounded-full transition shrink-0 mb-0.5 flex items-center gap-1 apple-press ${
            recording
              ? 'bg-[#ff453a] text-white px-2.5 animate-pulse'
              : 'text-hearth-muted hover:text-hearth-text hover:bg-hearth-hover'
          }`}
        >
          {recording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-white" />
              <span className="text-[11px] font-mono font-semibold">{recordSecs}s</span>
            </>
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        <button
          type="submit"
          disabled={timedOut || slowmodeRemMs > 0 || (!text.trim() && attachments.length === 0)}
          aria-label="Send message"
          className="p-2 rounded-full bg-hearth-accent hover:bg-hearth-accentHover disabled:opacity-35 text-white apple-press shrink-0 mb-0.5"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
