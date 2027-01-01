import type { AutoModConfig, UserProfile, UserSafetyPrefs } from '../types';
import { daysSince } from '../utils/format';

export interface AutoModVerdict {
  allowed: boolean;
  flagged: boolean;
  reason?: string;
}

export interface LinkRiskAnalysis {
  url: string;
  hostname: string;
  riskLevel: 'safe' | 'caution' | 'high';
  warnings: string[];
}

const recentSendTimestamps = new Map<string, number[]>();

const LOOKALIKE_PATTERNS = [
  /dlscord/i,
  /discorcl/i,
  /disc0rd/i,
  /steamcommunlty/i,
  /nitro[-_.]?free/i,
  /free[-_.]?nitro/i,
  /hearth[-_.]?gift/i,
  /airdrop[-_.]?claim/i,
];

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'is.gd',
  'cutt.ly',
  'shorturl.at',
]);

const SUSPICIOUS_TLDS = ['.ru', '.tk', '.ml', '.ga', '.cf', '.gq', '.top', '.xyz', '.click', '.zip'];

export function evaluateAutoMod(
  content: string,
  userId: string,
  channelId: string,
  config: AutoModConfig | undefined,
  isModerator: boolean
): AutoModVerdict {
  if (!config || !config.enabled || isModerator) {
    return { allowed: true, flagged: false };
  }

  const lower = content.toLowerCase();

  // 1. Blocked words
  for (const rawWord of config.blockedWords) {
    const word = rawWord.trim().toLowerCase();
    if (word && lower.includes(word)) {
      return {
        allowed: config.action !== 'block',
        flagged: true,
        reason: `AutoMod blocked restricted term ("${rawWord}").`,
      };
    }
  }

  // 2. Blocked regex patterns
  for (const rawPattern of config.blockedRegex) {
    const pattern = rawPattern.trim();
    if (!pattern) continue;
    try {
      const re = new RegExp(pattern, 'i');
      if (re.test(content)) {
        return {
          allowed: config.action !== 'block',
          flagged: true,
          reason: `AutoMod matched restricted pattern (/${pattern}/).`,
        };
      }
    } catch {
      // Ignore invalid regex entered by admin
    }
  }

  // 3. Invite link blocking
  if (config.blockInvites) {
    const inviteRe = /(discord\.gg\/|discord\.com\/invite\/|#\/invite\/[A-Za-z0-9]+)/i;
    if (inviteRe.test(content)) {
      return {
        allowed: config.action !== 'block',
        flagged: true,
        reason: 'AutoMod blocks external server invite links in this community.',
      };
    }
  }

  // 4. Anti-spam rate limit (X messages per Y seconds)
  if (config.rateLimitMaxMessages > 0 && config.rateLimitWindowSeconds > 0) {
    const key = `${channelId}:${userId}`;
    const now = Date.now();
    const windowMs = config.rateLimitWindowSeconds * 1000;
    const history = (recentSendTimestamps.get(key) || []).filter((t) => now - t < windowMs);
    if (history.length >= config.rateLimitMaxMessages) {
      return {
        allowed: false,
        flagged: true,
        reason: `Rate limit reached (${config.rateLimitMaxMessages} messages per ${config.rateLimitWindowSeconds}s). Slow down.`,
      };
    }
    history.push(now);
    recentSendTimestamps.set(key, history);
  }

  return { allowed: true, flagged: false };
}

export function analyzeExternalLink(rawUrl: string): LinkRiskAnalysis {
  const warnings: string[] = [];
  let hostname = rawUrl;
  let protocol = 'https:';

  try {
    const parsed = new URL(rawUrl);
    hostname = parsed.hostname.toLowerCase();
    protocol = parsed.protocol;

    if (protocol !== 'https:') {
      warnings.push(`Uses insecure protocol (${protocol}) instead of HTTPS.`);
    }
    if (parsed.username || parsed.password) {
      warnings.push('Contains embedded credentials (@) often used to spoof destinations.');
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')) {
      warnings.push('Points directly to a raw IP address rather than a verified domain.');
    }
    if (hostname.startsWith('xn--') || hostname.includes('.xn--')) {
      warnings.push('Uses Punycode / IDN characters which can disguise homoglyph phishing domains.');
    }
    if (SHORTENER_HOSTS.has(hostname)) {
      warnings.push('URL shortener hides the true final destination.');
    }
    if (SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld))) {
      warnings.push(`Domain uses a high-abuse top-level domain (${hostname.slice(hostname.lastIndexOf('.'))}).`);
    }
    if (LOOKALIKE_PATTERNS.some((re) => re.test(rawUrl))) {
      warnings.push('Matches known lookalike / phishing scam patterns.');
    }
    if (hostname.split('.').length >= 5) {
      warnings.push('Unusually deep subdomain chain.');
    }
  } catch {
    warnings.push('Malformed or unparseable URL.');
  }

  let riskLevel: LinkRiskAnalysis['riskLevel'] = 'safe';
  if (
    warnings.some(
      (w) =>
        w.includes('phishing') ||
        w.includes('Punycode') ||
        w.includes('embedded credentials') ||
        w.includes('raw IP')
    )
  ) {
    riskLevel = 'high';
  } else if (warnings.length > 0) {
    riskLevel = 'caution';
  }

  return { url: rawUrl, hostname, riskLevel, warnings };
}

export function shouldBlurAttachment(
  author: UserProfile | undefined,
  currentUserId: string,
  prefs: UserSafetyPrefs,
  explicitSpoiler?: boolean
): { blur: boolean; reason: string } {
  if (explicitSpoiler) {
    return { blur: true, reason: 'Marked as spoiler' };
  }
  if (!author || author.id === currentUserId || author.isBot) {
    return { blur: false, reason: '' };
  }
  const isFriend = prefs.friendIds.includes(author.id);
  if (prefs.mediaSpoilerNonFriends && !isFriend) {
    return { blur: true, reason: 'Media Shield: Sender is not in your friends list' };
  }
  if (prefs.mediaSpoilerNewAccountsDays > 0) {
    const ageDays = daysSince(author.createdAt);
    if (ageDays < prefs.mediaSpoilerNewAccountsDays) {
      return {
        blur: true,
        reason: `Media Shield: Account is ${Math.floor(ageDays)}d old (< ${prefs.mediaSpoilerNewAccountsDays}d)`,
      };
    }
  }
  return { blur: false, reason: '' };
}
