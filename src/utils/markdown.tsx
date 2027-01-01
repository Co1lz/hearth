import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink } from 'lucide-react';
import type { CustomEmoji } from '../types';
import { analyzeExternalLink } from '../services/safetyEngine';

interface MarkdownProps {
  content: string;
  customEmojis?: CustomEmoji[];
  onExternalLinkClick: (url: string) => void;
  phishingShieldEnabled?: boolean;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const highlightLine = (line: string) => {
    // Simple safe token highlighter without dangerouslySetInnerHTML
    const tokens = line.split(
      /(\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|await|async|import|export|from|if|else|for|while|type|interface|class|new|true|false|null|undefined|try|catch)\b|\b\d+(?:\.\d+)?\b)/g
    );
    return tokens.map((tok, i) => {
      if (!tok) return null;
      if (tok.startsWith('//')) {
        return (
          <span key={i} className="text-slate-500 italic">
            {tok}
          </span>
        );
      }
      if (/^["'`]/.test(tok)) {
        return (
          <span key={i} className="text-emerald-400">
            {tok}
          </span>
        );
      }
      if (
        /^(?:const|let|var|function|return|await|async|import|export|from|if|else|for|while|type|interface|class|new|true|false|null|undefined|try|catch)$/.test(
          tok
        )
      ) {
        return (
          <span key={i} className="text-indigo-400 font-medium">
            {tok}
          </span>
        );
      }
      if (/^\d+(?:\.\d+)?$/.test(tok)) {
        return (
          <span key={i} className="text-amber-400">
            {tok}
          </span>
        );
      }
      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
  };

  return (
    <div className="my-2 rounded-lg border border-hearth-border bg-black/50 overflow-hidden max-w-full">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/5 border-b border-hearth-border text-[11px] text-hearth-muted">
        <span className="font-mono uppercase tracking-wider">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-hearth-text transition"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono text-slate-200">
        {code.split('\n').map((line, idx) => (
          <div key={idx}>{highlightLine(line)}</div>
        ))}
      </pre>
    </div>
  );
}

function SpoilerSpan({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setRevealed((v) => !v)}
      title={revealed ? 'Click to hide spoiler' : 'Click to reveal spoiler'}
      className={`inline px-1.5 py-0.5 rounded transition text-left ${
        revealed
          ? 'bg-hearth-hover text-hearth-text'
          : 'bg-hearth-muted/30 text-transparent hover:bg-hearth-muted/45 select-none'
      }`}
    >
      {text}
    </button>
  );
}

export const MarkdownContent: React.FC<MarkdownProps> = ({
  content,
  customEmojis = [],
  onExternalLinkClick,
  phishingShieldEnabled = true,
}) => {
  const emojiMap = new Map(customEmojis.map((e) => [e.name.toLowerCase(), e]));

  const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
    const pattern =
      /(`[^`]+`|\|\|[^|]+\|\||\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|https?:\/\/[^\s<>()]+|:[a-zA-Z0-9_]{2,32}:)/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }
      const token = match[0];
      const key = `${keyPrefix}-${match.index}`;

      if (token.startsWith('`') && token.endsWith('`')) {
        parts.push(
          <code
            key={key}
            className="px-1.5 py-0.5 mx-0.5 rounded bg-hearth-input border border-hearth-border font-mono text-[0.85em] text-hearth-accent"
          >
            {token.slice(1, -1)}
          </code>
        );
      } else if (token.startsWith('||') && token.endsWith('||')) {
        parts.push(<SpoilerSpan key={key} text={token.slice(2, -2)} />);
      } else if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(
          <strong key={key} className="font-semibold text-hearth-text">
            {renderInline(token.slice(2, -2), key)}
          </strong>
        );
      } else if (token.startsWith('~~') && token.endsWith('~~')) {
        parts.push(
          <del key={key} className="opacity-70">
            {token.slice(2, -2)}
          </del>
        );
      } else if (token.startsWith('*') && token.endsWith('*')) {
        parts.push(
          <em key={key} className="italic">
            {token.slice(1, -1)}
          </em>
        );
      } else if (token.startsWith('http://') || token.startsWith('https://')) {
        const analysis = analyzeExternalLink(token);
        const isHighRisk = phishingShieldEnabled && analysis.riskLevel === 'high';
        parts.push(
          <button
            key={key}
            type="button"
            onClick={() => onExternalLinkClick(token)}
            className={`inline-flex items-center gap-1 underline underline-offset-2 break-all text-left transition ${
              isHighRisk
                ? 'text-red-400 hover:text-red-300 bg-red-500/10 px-1 rounded'
                : 'text-hearth-accent hover:opacity-80'
            }`}
            title={
              isHighRisk
                ? 'Phishing Shield flagged this link — click to inspect'
                : 'Opens External Link Shield'
            }
          >
            {isHighRisk && <AlertTriangle className="w-3.5 h-3.5 shrink-0 inline" />}
            <span>{token}</span>
            <ExternalLink className="w-3 h-3 shrink-0 inline opacity-70" />
          </button>
        );
      } else if (token.startsWith(':') && token.endsWith(':')) {
        const code = token.slice(1, -1).toLowerCase();
        const custom = emojiMap.get(code);
        if (custom) {
          parts.push(
            <img
              key={key}
              src={custom.imageUrl}
              alt={token}
              title={token}
              className={`inline-block w-5 h-5 align-text-bottom mx-0.5 rounded ${
                custom.animated ? 'animate-pulse' : ''
              }`}
            />
          );
        } else {
          parts.push(token);
        }
      }

      lastIndex = match.index + token.length;
    }

    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }
    return parts;
  };

  // Split out fenced code blocks first
  const segments = content.split(/(```[\w-]*\n[\s\S]*?```)/g);

  return (
    <div className="space-y-1 text-sm leading-relaxed break-words">
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const firstNl = seg.indexOf('\n');
          const lang = firstNl > 3 ? seg.slice(3, firstNl).trim() : '';
          const code = firstNl > -1 ? seg.slice(firstNl + 1, -3).replace(/\n$/, '') : seg.slice(3, -3);
          return <CodeBlock key={segIdx} lang={lang} code={code} />;
        }

        const lines = seg.split('\n');
        return (
          <React.Fragment key={segIdx}>
            {lines.map((line, lineIdx) => {
              if (!line && lineIdx === lines.length - 1 && lines.length > 1) return null;
              if (line.startsWith('> ')) {
                return (
                  <blockquote
                    key={`${segIdx}-${lineIdx}`}
                    className="border-l-2 border-hearth-accent/70 pl-3 py-0.5 my-1 text-hearth-muted bg-hearth-hover/40 rounded-r"
                  >
                    {renderInline(line.slice(2), `${segIdx}-${lineIdx}`)}
                  </blockquote>
                );
              }
              return (
                <div key={`${segIdx}-${lineIdx}`} className="min-h-[1.25rem]">
                  {renderInline(line, `${segIdx}-${lineIdx}`)}
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};
