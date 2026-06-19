const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || '';

function assertApiConfigured() {
  if (!API_BASE) {
    throw new Error(
      'API URL is not configured. Set NEXT_PUBLIC_API_URL in frontend/.env.local to your Terraform api_endpoint, then restart npm run dev.',
    );
  }
}

export type User = {
  userId: string;
  username: string;
  email: string;
  bestScore: number;
  gamesPlayed: number;
  createdAt?: string;
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  username: string;
  bestScore: number;
  updatedAt: string;
};

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  assertApiConfigured();
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}

export async function registerUser(input: {
  email: string;
  username: string;
  password: string;
}) {
  return request<{ token: string; user: User }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginUser(input: {
  identifier: string;
  password: string;
}) {
  return request<{ token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchMe(token: string) {
  return request<{ user: User }>('/auth/me', {}, token);
}

export async function submitScore(token: string, score: number) {
  return request<{
    score: number;
    isBest: boolean;
    bestScore: number;
    gamesPlayed: number;
  }>(
    '/scores',
    {
      method: 'POST',
      body: JSON.stringify({ score }),
    },
    token,
  );
}

export async function fetchLeaderboard(limit = 25) {
  return request<{ entries: LeaderboardEntry[]; count: number }>(
    `/leaderboard?limit=${limit}`,
  );
}

export async function fetchMyRank(token: string) {
  return request<{
    rank: number | null;
    bestScore: number;
    gamesPlayed: number;
    username?: string;
    message?: string;
  }>('/users/me/rank', {}, token);
}

export async function healthCheck() {
  return request<{ ok: boolean; service: string }>('/health');
}

export async function forgotUsername(email: string) {
  return request<{
    message: string;
    deliveryPreview?: string;
    deliveryChannel?: string;
  }>('/auth/forgot-username', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function forgotPassword(email: string) {
  return request<{
    message: string;
    deliveryPreview?: string;
    deliveryChannel?: string;
  }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(input: {
  email: string;
  code: string;
  newPassword: string;
}) {
  return request<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
