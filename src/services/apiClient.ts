let activeUserId = 'usr-1';

export function setActiveUserId(userId: string) {
  activeUserId = userId;
}

export function getActiveUserId(): string {
  return activeUserId;
}

export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('x-active-user-id', activeUserId);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      message = errBody.error || errBody.message || message;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }

  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Unexpected non-JSON response (${res.status}) from ${url}`);
  }
}

export async function downloadWithAuth(url: string, filename: string): Promise<void> {
  const res = await fetch(url, {
    headers: { 'x-active-user-id': activeUserId },
  });
  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.error || err.message || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}
