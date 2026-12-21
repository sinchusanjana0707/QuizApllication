let memoryToken: string | null = null;
let firebaseTokenGetter: (() => Promise<string | null>) | null = null;

export function setMemorySessionToken(token: string | null): void {
  memoryToken = token;
}

export function getMemorySessionToken(): string | null {
  return memoryToken;
}

export function registerFirebaseTokenGetter(getter: (() => Promise<string | null>) | null): void {
  firebaseTokenGetter = getter;
}

async function resolveBearerToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  if (firebaseTokenGetter) {
    try {
      return await firebaseTokenGetter();
    } catch {
      return null;
    }
  }
  return null;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string | null,
): Promise<T> {
  const token = explicitToken !== undefined ? explicitToken : await resolveBearerToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const serverError =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null;
    if (serverError) {
      throw new Error(serverError);
    }
    if (response.status === 404 && path.startsWith('/api/')) {
      throw new Error(
        'Backend API route not found (404). Make sure the app is running the full Node/Express server (`npm start`), not a static frontend-only deploy.',
      );
    }
    throw new Error(`Request failed (${response.status})`);
  }

  return data as T;
}
