// Native browser Web Crypto API: ECDH P-256 + AES-GCM 256-bit for 1-on-1 E2EE DMs

const KEY_STORAGE_PREFIX = 'hearth_e2ee_keypair_v1_';

interface StoredKeyPair {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

const memoryCache = new Map<string, { publicKeyJwk: JsonWebKey; privateKey: CryptoKey }>();

function toBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function ensureUserE2EEKeyPair(
  userId: string
): Promise<{ publicKeyJwk: JsonWebKey; privateKey: CryptoKey }> {
  const cached = memoryCache.get(userId);
  if (cached) return cached;

  const storageKey = `${KEY_STORAGE_PREFIX}${userId}`;
  const raw = localStorage.getItem(storageKey);

  if (raw) {
    try {
      const parsed: StoredKeyPair = JSON.parse(raw);
      const privateKey = await crypto.subtle.importKey(
        'jwk',
        parsed.privateKeyJwk,
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        ['deriveKey']
      );
      const entry = { publicKeyJwk: parsed.publicKeyJwk, privateKey };
      memoryCache.set(userId, entry);
      return entry;
    } catch {
      // Regenerate below if corrupted
    }
  }

  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );

  const publicKeyJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  localStorage.setItem(storageKey, JSON.stringify({ publicKeyJwk, privateKeyJwk }));

  const entry = { publicKeyJwk, privateKey: pair.privateKey };
  memoryCache.set(userId, entry);
  return entry;
}

export async function rotateUserE2EEKeyPair(
  userId: string
): Promise<{ publicKeyJwk: JsonWebKey; privateKey: CryptoKey }> {
  localStorage.removeItem(`${KEY_STORAGE_PREFIX}${userId}`);
  memoryCache.delete(userId);
  return ensureUserE2EEKeyPair(userId);
}

async function deriveSharedAesKey(
  myPrivateKey: CryptoKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<CryptoKey> {
  const peerPublicKey = await crypto.subtle.importKey(
    'jwk',
    peerPublicKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: peerPublicKey },
    myPrivateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptDmMessage(
  plaintext: string,
  myUserId: string,
  peerPublicKeyJwk: JsonWebKey
): Promise<{ ciphertext: string; iv: string; senderPublicKeyJwk: JsonWebKey }> {
  const { privateKey, publicKeyJwk } = await ensureUserE2EEKeyPair(myUserId);
  const aesKey = await deriveSharedAesKey(privateKey, peerPublicKeyJwk);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  return {
    ciphertext: toBase64(encrypted),
    iv: toBase64(iv),
    senderPublicKeyJwk: publicKeyJwk,
  };
}

export async function decryptDmMessage(
  ciphertext: string,
  ivB64: string,
  myUserId: string,
  otherPartyPublicKeyJwk: JsonWebKey
): Promise<string> {
  try {
    const { privateKey } = await ensureUserE2EEKeyPair(myUserId);
    const aesKey = await deriveSharedAesKey(privateKey, otherPartyPublicKeyJwk);
    const iv = fromBase64(ivB64);
    const cipherBytes = fromBase64(ciphertext);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      aesKey,
      cipherBytes.buffer as ArrayBuffer
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return '[Encrypted message — keys changed or unable to decrypt on this device]';
  }
}

export async function computeSafetyFingerprint(
  jwkA: JsonWebKey | undefined,
  jwkB: JsonWebKey | undefined
): Promise<string> {
  if (!jwkA?.x || !jwkA?.y || !jwkB?.x || !jwkB?.y) {
    return 'PENDING KEY EXCHANGE';
  }
  const parts = [`${jwkA.x}.${jwkA.y}`, `${jwkB.x}.${jwkB.y}`].sort();
  const data = new TextEncoder().encode(parts.join('::HEARTH-E2EE-V1::'));
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  // Format as 6 groups of 5 digits (Signal-style safety number)
  const digits: string[] = [];
  for (let i = 0; i < 30; i += 5) {
    let val = 0;
    for (let j = 0; j < 5; j++) {
      val = (val * 256 + bytes[(i + j) % bytes.length]) % 100000;
    }
    digits.push(val.toString().padStart(5, '0'));
  }
  return digits.join(' ');
}

export async function sha256ArrayBuffer(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
