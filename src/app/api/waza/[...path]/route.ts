const responseHeaders = [
  "cache-control",
  "content-type",
  "x-anonymous-session",
  "x-quota-resets-at",
  "x-request-id",
];

type RouteContext = { params: Promise<{ path: string[] }> };

function isAllowed(method: string, segments: string[]) {
  const route = segments.join("/");
  const validId = (value?: string) =>
    Boolean(value && /^[A-Za-z0-9-]{1,80}$/.test(value));

  if (method === "GET") {
    return (
      route === "health" ||
      route === "ready" ||
      route === "chats" ||
      route === "me/quota" ||
      (segments[0] === "chats" && segments.length === 2 && validId(segments[1]))
    );
  }
  if (method === "POST") {
    return (
      route === "auth/google" ||
      route === "chats" ||
      route === "chats/stream" ||
      route === "products/analyze" ||
      (segments[0] === "chats" &&
        validId(segments[1]) &&
        segments[2] === "messages" &&
        (segments.length === 3 ||
          (segments.length === 4 && segments[3] === "stream")))
    );
  }
  return (
    method === "DELETE" &&
    segments[0] === "chats" &&
    segments.length === 2 &&
    validId(segments[1])
  );
}

function apiBase() {
  const configured =
    process.env.WAZA_API_BASE_URL || "http://localhost:8080/v1";
  const base = new URL(configured);
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password
  ) {
    throw new Error(
      "WAZA_API_BASE_URL must be an HTTP(S) URL without credentials",
    );
  }
  return base.href.replace(/\/$/, "");
}

async function forward(request: Request, context: RouteContext) {
  const { path } = await context.params;
  if (!isAllowed(request.method, path)) {
    return Response.json(
      { error: { code: "not_found", message: "API route not available" } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const headers = new Headers();
  for (const name of [
    "accept",
    "authorization",
    "content-type",
    "idempotency-key",
    "x-anonymous-session",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const incoming = new URL(request.url);
  const query = new URLSearchParams();
  if (request.method === "GET" && path.join("/") === "chats") {
    for (const key of ["limit", "offset"]) {
      const value = incoming.searchParams.get(key);
      if (value) query.set(key, value);
    }
  }

  const endpoint = `${apiBase()}/${path.map(encodeURIComponent).join("/")}`;
  const target = `${endpoint}${query.size ? `?${query}` : ""}`;
  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      ...(hasBody
        ? ({ duplex: "half" } as RequestInit & { duplex: "half" })
        : {}),
      cache: "no-store",
      redirect: "manual",
    });
    const outgoingHeaders = new Headers({ "Cache-Control": "no-store" });
    for (const name of responseHeaders) {
      const value = upstream.headers.get(name);
      if (value) outgoingHeaders.set(name, value);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: outgoingHeaders,
    });
  } catch {
    return Response.json(
      {
        error: {
          code: "api_unavailable",
          message:
            "Waza could not connect to its API. Check the connection and retry.",
        },
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export const GET = forward;
export const POST = forward;
export const DELETE = forward;
