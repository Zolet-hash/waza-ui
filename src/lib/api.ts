export type Quota = {
  limit: number;
  used: number;
  remaining: number;
  resets_at: string;
  tier: string;
};
export type SourceStatus = { source: string; status: string; detail?: string };
export type Product = {
  marketplace: string;
  title: string;
  price?: number;
  currency?: string;
  description?: string;
  specifications?: Record<string, string>;
  seller?: string;
  delivery_cost?: number;
  url?: string;
  rating?: number;
  feedback?: string;
  price_basis?: string;
  recommendation?: string;
  analysis_is_model_generated?: boolean;
};
export type ChatResponse = {
  chat_id: string;
  title: string;
  answer: string;
  products: Product[];
  sources: SourceStatus[];
  quota?: Quota;
  anonymous_session?: string;
  request_id?: string;
  analysis_is_model_generated?: boolean;
};
export type Chat = {
  id: string;
  title: string;
  messages?: { role: string; content: string; created_at: string }[];
  created_at: string;
  updated_at: string;
};
export type ApiError = Error & {
  status?: number;
  code?: string;
  resetsAt?: string;
};

const base = "/api/waza";
const TOKEN_KEY = "waza.access-token";
const ANON_KEY = "waza.anonymous-session";
export const authToken = () =>
  typeof window === "undefined" ? null : sessionStorage.getItem(TOKEN_KEY);
export const setAuthToken = (token: string | null) => {
  if (typeof window === "undefined") return;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
};
export const clearAuth = () => setAuthToken(null);
const anonSession = () =>
  typeof window === "undefined" ? null : localStorage.getItem(ANON_KEY);
function headers(idempotency?: string) {
  const h = new Headers({ "Content-Type": "application/json" });
  const token = authToken();
  const anon = anonSession();
  if (token) h.set("Authorization", `Bearer ${token}`);
  if (anon) h.set("X-Anonymous-Session", anon);
  if (idempotency) h.set("Idempotency-Key", idempotency);
  return h;
}
function saveAnonymous(
  response: Response,
  body?: { anonymous_session?: string },
) {
  const value =
    response.headers.get("X-Anonymous-Session") || body?.anonymous_session;
  if (value && typeof window !== "undefined")
    localStorage.setItem(ANON_KEY, value);
}
export const idempotencyKey = (): string => crypto.randomUUID();

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const json = await response.json().catch(() => ({}));
  saveAnonymous(response, json);
  if (!response.ok) {
    const info = json?.error || {};
    const error = new Error(
      info.message || `Request failed (${response.status})`,
    ) as ApiError;
    error.status = response.status;
    error.code = info.code;
    error.resetsAt = response.headers.get("X-Quota-Resets-At") || undefined;
    throw error;
  }
  return json as T;
}

export async function sendChat(
  message: string,
  chatId: string | null,
  signal: AbortSignal,
  onProgress: (event: string, message: string) => void,
  key = idempotencyKey(),
) {
  const path = chatId
    ? `/chats/${encodeURIComponent(chatId)}/messages/stream`
    : "/chats/stream";
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: headers(key),
    body: JSON.stringify({ message }),
    signal,
    cache: "no-store",
  });
  if (!response.ok) return parseResponse<ChatResponse>(response);
  if (!response.body)
    throw new Error("The API returned an empty event stream.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let event = "message";
  let data = "";
  let final: ChatResponse | null = null;
  const dispatch = () => {
    if (!data) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      parsed = data;
    }
    if (event === "final") {
      final = parsed as ChatResponse;
      saveAnonymous(response, final);
    } else {
      const value =
        typeof parsed === "string"
          ? parsed
          : (parsed as { message?: string })?.message || "";
      onProgress(event, value);
    }
    event = "message";
    data = "";
  };
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line) dispatch();
      else if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:"))
        data += (data ? "\n" : "") + line.slice(5).trimStart();
    }
    if (done) break;
  }
  dispatch();
  if (!final)
    throw new Error(
      "The connection ended before Waza sent a final result. Your message is still here; retry when connected.",
    );
  return final;
}

export async function analyzeProduct(
  url: string,
  question: string,
  signal: AbortSignal,
  key = idempotencyKey(),
) {
  const response = await fetch(`${base}/products/analyze`, {
    method: "POST",
    headers: headers(key),
    body: JSON.stringify({ url, question }),
    signal,
    cache: "no-store",
  });
  return parseResponse<{
    url: string;
    status: string;
    message: string;
    risk_signals: string[];
    sources: SourceStatus[];
    quota: Quota;
  }>(response);
}
export async function getChats(signal?: AbortSignal) {
  return parseResponse<{ items: Chat[]; limit: number; offset: number }>(
    await fetch(`${base}/chats`, {
      headers: headers(),
      signal,
      cache: "no-store",
    }),
  );
}
export async function getChat(id: string, signal?: AbortSignal) {
  return parseResponse<Chat>(
    await fetch(`${base}/chats/${encodeURIComponent(id)}`, {
      headers: headers(),
      signal,
      cache: "no-store",
    }),
  );
}
export async function deleteChat(id: string) {
  return parseResponse<void>(
    await fetch(`${base}/chats/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: headers(),
      cache: "no-store",
    }),
  );
}
export async function getQuota(signal?: AbortSignal) {
  return parseResponse<Quota>(
    await fetch(`${base}/me/quota`, {
      headers: headers(),
      signal,
      cache: "no-store",
    }),
  );
}
export async function exchangeGoogleToken(id_token: string) {
  const response = await fetch(`${base}/auth/google`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ id_token }),
    cache: "no-store",
  });
  const data = await parseResponse<{ access_token: string }>(response);
  setAuthToken(data.access_token);
  return data;
}
export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
