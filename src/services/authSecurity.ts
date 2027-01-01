// Native Web Crypto Password Hashing (PBKDF2-SHA256) & Cryptographic 6-Digit Email Verification Codes

const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function deriveHash(secret: string, salt: Uint8Array): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

export async function hashSecret(secret: string): Promise<{ hash: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const derived = await deriveHash(secret, salt);
  return {
    hash: bytesToBase64(derived),
    salt: bytesToBase64(salt),
  };
}

export async function verifySecret(secret: string, storedHash: string, storedSalt: string): Promise<boolean> {
  try {
    const salt = base64ToBytes(storedSalt);
    const expected = base64ToBytes(storedHash);
    const actual = await deriveHash(secret, salt);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function generateVerificationCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const num = 100000 + (buf[0] % 900000);
  return String(num);
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasCaseOrSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 8,
    hasLetter: /[a-zA-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasCaseOrSymbol: (/[a-z]/.test(password) && /[A-Z]/.test(password)) || /[^a-zA-Z0-9]/.test(password),
  };

  if (!password) {
    return { score: 0, label: 'Enter a password', color: '#636369', checks };
  }

  let score = 0;
  if (checks.minLength) score++;
  if (checks.hasLetter) score++;
  if (checks.hasNumber) score++;
  if (checks.hasCaseOrSymbol) score++;
  if (password.length < 8) score = Math.min(score, 1);

  const clamped = Math.max(1, Math.min(4, score)) as 1 | 2 | 3 | 4;
  const meta: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
    1: { label: 'Weak', color: '#ff453a' },
    2: { label: 'Fair', color: '#ff9f0a' },
    3: { label: 'Strong', color: '#32ade6' },
    4: { label: 'Very Strong', color: '#30d158' },
  };
  return { score: clamped, label: meta[clamped].label, color: meta[clamped].color, checks };
}
