import { API_URL } from '../config';

/**
 * Calls the /videos API. Resolves with the JSON body; rejects with an Error
 * carrying the server's message and `status`.
 */
export async function videoRequest(token, path = '', { method = 'GET', body, keepalive = false } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/videos${path}`, {
      method,
      keepalive,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}
