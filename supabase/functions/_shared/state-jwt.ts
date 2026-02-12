const encoder = new TextEncoder();

async function getKey(): Promise<CryptoKey> {
  const secret = Deno.env.get('OAUTH_STATE_SECRET');
  if (!secret) throw new Error('OAUTH_STATE_SECRET not set');
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function base64UrlEncode(data: Uint8Array): string {
  return btoa(String.fromCharCode(...data))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export async function signState(payload: Record<string, string>): Promise<string> {
  const key = await getKey();
  const data = JSON.stringify({ ...payload, iat: Date.now() });
  const dataBytes = encoder.encode(data);
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, dataBytes)
  );
  return `${base64UrlEncode(dataBytes)}.${base64UrlEncode(signature)}`;
}

export async function verifyState(token: string): Promise<Record<string, string>> {
  const [dataPart, sigPart] = token.split('.');
  if (!dataPart || !sigPart) throw new Error('Invalid state token');

  const key = await getKey();
  const dataBytes = base64UrlDecode(dataPart);
  const sigBytes = base64UrlDecode(sigPart);

  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, dataBytes);
  if (!valid) throw new Error('Invalid state signature');

  const payload = JSON.parse(new TextDecoder().decode(dataBytes));

  // Reject tokens older than 10 minutes
  if (Date.now() - payload.iat > 10 * 60 * 1000) {
    throw new Error('State token expired');
  }

  return payload;
}
