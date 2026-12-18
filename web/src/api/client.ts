import { clientId } from '@/realtime';
import { useAuthStore } from '@/stores/auth';
import { STATIC, demoApi } from './demo';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

// request 是共用底層：自動帶 token，錯誤時丟出帶後端訊息的 ApiError。
// 收到 401（token 失效、帳號被停用）就清掉登入狀態，由路由守衛導回登入頁。
async function request(path: string, init: RequestInit): Promise<Response> {
  if (STATIC) throw new ApiError(501, '展示版沒有後端，這個功能無法使用');
  const auth = useAuthStore();
  const headers = new Headers(init.headers);
  if (auth.token) headers.set('Authorization', `Bearer ${auth.token}`);
  // 即時同步用：伺服器把它放進通知，這個分頁收到自己造成的通知時會忽略
  headers.set('X-Client-Id', clientId);
  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 401 && auth.token) auth.clear();
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error ?? `請求失敗（${res.status}）`);
  }
  return res;
}

// apiUpload 用 multipart 上傳單一檔案（欄位名 file），回傳後端 JSON；fields 是一起送的其他欄位（例如績效附件的 section）。
export async function apiUpload<T>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
  const body = new FormData();
  body.append('file', file);
  for (const [k, v] of Object.entries(fields)) body.append(k, v);
  return (await request(path, { method: 'POST', body })).json() as Promise<T>;
}

// apiBlob 帶 token 下載檔案；附件下載需要登入，不能直接用 <img src> 或 <a href>。
export async function apiBlob(path: string): Promise<Blob> {
  return (await request(path, { method: 'GET' })).blob();
}

// api 送 JSON 呼叫後端 /api；204 回 undefined。
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  if (STATIC) {
    try {
      return demoApi(method, path, body) as T;
    } catch (e) {
      throw new ApiError(501, (e as Error).message);
    }
  }
  const res = await request(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return (res.status === 204 ? undefined : await res.json()) as T;
}
