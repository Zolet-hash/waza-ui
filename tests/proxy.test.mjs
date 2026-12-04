import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../.test-build/app/api/waza/[...path]/route.js";

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

test("proxy forwards approved API routes and selected headers", async () => {
  let forwarded;
  global.fetch = async (url, init) => {
    forwarded = { url, init };
    return Response.json({ status: "ok" });
  };
  const request = new Request("http://localhost:3000/api/waza/health");
  const response = await GET(request, {
    params: Promise.resolve({ path: ["health"] }),
  });
  assert.equal(response.status, 200);
  assert.equal(forwarded.url, "http://localhost:8080/v1/health");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("proxy rejects paths outside the explicit API allowlist", async () => {
  let fetched = false;
  global.fetch = async () => {
    fetched = true;
    return Response.json({});
  };
  const response = await GET(new Request("http://localhost/api/waza/users"), {
    params: Promise.resolve({ path: ["users"] }),
  });
  assert.equal(response.status, 404);
  assert.equal(fetched, false);
});

test("proxy streams SSE and forwards auth and idempotency headers", async () => {
  let forwarded;
  global.fetch = async (url, init) => {
    forwarded = { url, init };
    return new Response(
      "event: progress\ndata: searching\n\nevent: final\ndata: {}\n\n",
      {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      },
    );
  };
  const request = new Request("http://localhost:3000/api/waza/chats/stream", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer session-token",
      "Idempotency-Key": "same-action",
      "X-Anonymous-Session": "anonymous-session",
      Cookie: "must-not-be-forwarded=1",
    },
    body: JSON.stringify({ message: "compare phones" }),
  });
  const response = await POST(request, {
    params: Promise.resolve({ path: ["chats", "stream"] }),
  });
  assert.equal(forwarded.url, "http://localhost:8080/v1/chats/stream");
  assert.equal(
    forwarded.init.headers.get("Authorization"),
    "Bearer session-token",
  );
  assert.equal(forwarded.init.headers.get("Idempotency-Key"), "same-action");
  assert.equal(
    forwarded.init.headers.get("X-Anonymous-Session"),
    "anonymous-session",
  );
  assert.equal(forwarded.init.headers.get("Cookie"), null);
  assert.equal(response.headers.get("Content-Type"), "text/event-stream");
  assert.match(await response.text(), /event: final/);
});
