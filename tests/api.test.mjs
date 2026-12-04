import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import api from "../.test-build/lib/api.js";

const values = new Map();
global.window = {};
global.localStorage = {
  getItem: (key) => values.get(`local:${key}`) || null,
  setItem: (key, value) => values.set(`local:${key}`, value),
  removeItem: (key) => values.delete(`local:${key}`),
};
global.sessionStorage = {
  getItem: (key) => values.get(`session:${key}`) || null,
  setItem: (key, value) => values.set(`session:${key}`, value),
  removeItem: (key) => values.delete(`session:${key}`),
};
const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  values.clear();
});

test("chat stream sends session and idempotency headers and reports only API progress", async () => {
  values.set("local:waza.anonymous-session", "anon-signed-session");
  values.set("session:waza.access-token", "bearer-session");
  let received;
  global.fetch = async (url, init) => {
    received = {
      url,
      headers: new Headers(init.headers),
      body: JSON.parse(init.body),
    };
    const stream = [
      'event: progress\ndata: {"message":"Searching Jumia"}\n\n',
      'event: source_status\ndata: {"message":"Kilimall is unavailable"}\n\n',
      'event: final\ndata: {"chat_id":"chat-1","title":"Laptop","answer":"Listings unavailable","products":[],"sources":[{"source":"Jumia","status":"unavailable"}],"anonymous_session":"new-session"}\n\n',
    ].join("");
    return new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
  };
  const events = [];
  const result = await api.sendChat(
    "laptop under KSh 70,000",
    null,
    new AbortController().signal,
    (event, message) => events.push({ event, message }),
    "stable-action-key",
  );
  assert.equal(received.url, "/api/waza/chats/stream");
  assert.equal(received.headers.get("Idempotency-Key"), "stable-action-key");
  assert.equal(
    received.headers.get("X-Anonymous-Session"),
    "anon-signed-session",
  );
  assert.equal(received.headers.get("Authorization"), "Bearer bearer-session");
  assert.equal(received.body.message, "laptop under KSh 70,000");
  assert.deepEqual(events, [
    { event: "progress", message: "Searching Jumia" },
    { event: "source_status", message: "Kilimall is unavailable" },
  ]);
  assert.equal(result.chat_id, "chat-1");
  assert.equal(localStorage.getItem("waza.anonymous-session"), "new-session");
});

test("quota errors preserve API code, status and authoritative reset time", async () => {
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        error: {
          code: "daily_quota_exhausted",
          message: "Daily limit reached",
        },
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "X-Quota-Resets-At": "2026-12-05T00:00:00Z",
        },
      },
    );
  await assert.rejects(
    api.analyzeProduct(
      "https://www.jumia.co.ke/item",
      "",
      new AbortController().signal,
      "quota-key",
    ),
    (error) =>
      error.status === 429 &&
      error.code === "daily_quota_exhausted" &&
      error.resetsAt === "2026-12-05T00:00:00Z",
  );
});

test("a retry of the same chat action can reuse its idempotency key", async () => {
  const keys = [];
  global.fetch = async (_url, init) => {
    keys.push(new Headers(init.headers).get("Idempotency-Key"));
    return new Response(
      'event: final\ndata: {"chat_id":"chat-2","answer":"Done","products":[],"sources":[]}\n\n',
      { status: 200, headers: { "Content-Type": "text/event-stream" } },
    );
  };
  const key = "same-action-key";
  await api.sendChat(
    "compare phones",
    null,
    new AbortController().signal,
    () => {},
    key,
  );
  await api.sendChat(
    "compare phones",
    null,
    new AbortController().signal,
    () => {},
    key,
  );
  assert.deepEqual(keys, [key, key]);
});
