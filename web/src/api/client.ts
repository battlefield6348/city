import { useAuthStore } from '@/stores/auth';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

// api 呼叫後端 /api；自動帶 token，錯誤時丟出帶後端訊息的 ApiError。
// 收到 401（token 失效、帳號被停用）就清掉登入狀態，由路由守衛導回登入頁。
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const auth = useAuthStore();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (res.status === 401 && auth.token) auth.clear();
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error ?? `請求失敗（${res.status}）`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
