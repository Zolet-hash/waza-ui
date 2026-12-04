"use client";

import Script from "next/script";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  analyzeProduct,
  authToken,
  Chat,
  clearAuth,
  deleteChat,
  exchangeGoogleToken,
  getChat,
  getChats,
  getQuota,
  googleClientId,
  idempotencyKey,
  Product,
  Quota,
  sendChat,
  SourceStatus,
} from "@/lib/api";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: Record<string, unknown>,
          ) => void;
        };
      };
    };
  }
}
type Turn = {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  sources?: SourceStatus[];
  model?: boolean;
};
function Icon({
  name,
}: {
  name:
    | "bag"
    | "search"
    | "arrow"
    | "menu"
    | "close"
    | "link"
    | "plus"
    | "wifi"
    | "spark";
}) {
  const paths: Record<string, React.ReactNode> = {
    bag: (
      <>
        <path d="M5 9h14l1 12H4L5 9Z" />
        <path d="M8 9V6a4 4 0 0 1 8 0v3" />
        <path d="m12 12 .6 2.1 2 .6-2 .6L12 17l-.6-1.7-2-.6 2-.6.6-2.1Z" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.7" />
        <path d="m16 16 4 4" />
      </>
    ),
    arrow: (
      <>
        <path d="M4 12h15" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7.1 0l2-2A5 5 0 0 0 12 4l-1.1 1.1" />
        <path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20l1.1-1.1" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    wifi: (
      <>
        <path d="M5 9a11 11 0 0 1 14 0M8 12a6.5 6.5 0 0 1 8 0M11 15a2 2 0 0 1 2 0" />
        <path d="m4 4 16 16" />
      </>
    ),
    spark: (
      <path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z" />
    ),
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="icon"
    >
      {paths[name]}
    </svg>
  );
}
function Logo() {
  return (
    <a className="logo" href="#home" aria-label="Waza home">
      <span className="logo-mark">
        <Icon name="bag" />
      </span>
      <span>
        waza<span className="logo-dot">.</span>
      </span>
    </a>
  );
}
function money(value?: number, currency = "KES") {
  if (value == null) return "Price not listed";
  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}
function sourceLabel(status: string) {
  return status.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
}

export default function WazaApp() {
  const [query, setQuery] = useState("");
  const [url, setUrl] = useState("");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [retryAction, setRetryAction] = useState<{
    message: string;
    chatId: string | null;
    key: string;
  } | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [error, setError] = useState("");
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [analysis, setAnalysis] = useState<{
    message: string;
    sources: SourceStatus[];
    status: string;
  } | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [installHelp, setInstallHelp] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [offline, setOffline] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"ask" | "link">("ask");
  const formRef = useRef<HTMLFormElement>(null);
  const googleRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hydrate = setTimeout(() => {
      setSignedIn(!!authToken());
      setOffline(!navigator.onLine);
    }, 0);
    const onOnline = () => setOffline(false),
      onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    const install = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const done = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("appinstalled", done);
    return () => {
      clearTimeout(hydrate);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("appinstalled", done);
      abortRef.current?.abort();
    };
  }, []);
  useEffect(() => {
    progressRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [progress]);
  useEffect(() => {
    if (signedIn) {
      const c = new AbortController();
      getQuota(c.signal)
        .then(setQuota)
        .catch((e) => {
          if ((e as { status?: number }).status === 401) {
            clearAuth();
            setSignedIn(false);
            setQuota(null);
            setError(
              "Your session expired. Your draft is still here; sign in again to save chats.",
            );
          }
        });
      return () => c.abort();
    }
  }, [signedIn]);
  const initializeGoogle = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      googleClientId &&
      window.google &&
      googleRef.current
    ) {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          try {
            await exchangeGoogleToken(credential);
            setSignedIn(true);
            setError("");
          } catch {
            setError("Sign-in could not be completed. Please try again.");
          }
        },
      });
      window.google.accounts.id.renderButton(googleRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: 240,
      });
    }
  }, []);
  useEffect(() => {
    initializeGoogle();
  }, [initializeGoogle]);
  const showHistory = async () => {
    setHistoryOpen(true);
    setHistoryError("");
    try {
      const data = await getChats();
      setChats(data.items || []);
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        clearAuth();
        setSignedIn(false);
        setHistoryError(
          "Your session expired. Sign in again to view saved chats.",
        );
      } else
        setHistoryError(
          "Saved chats couldn’t load. Check your connection and retry.",
        );
    }
  };
  const send = async (e?: FormEvent, retryKey?: string) => {
    e?.preventDefault();
    const retrying = !!retryKey;
    const message =
      retrying && retryAction ? retryAction.message : query.trim();
    if (!message || busy) return;
    if (message.length > 1200) {
      setError("Keep your request under 1,200 characters.");
      return;
    }
    const key = retryKey || idempotencyKey();
    const actionChatId = retrying && retryAction ? retryAction.chatId : chatId;
    setError("");
    setQuotaBlocked(false);
    setAnalysis(null);
    if (!retrying) {
      setQuery("");
      setTurns((v) => [...v, { role: "user", content: message }]);
    }
    setBusy(true);
    setProgress([]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await sendChat(
        message,
        actionChatId,
        controller.signal,
        (kind, text) =>
          setProgress((v) => [
            ...v,
            kind === "source_status" ? `Source update: ${text}` : text,
          ]),
        key,
      );
      setRetryAction(null);
      setChatId(result.chat_id);
      setQuota(result.quota || null);
      setTurns((v) => [
        ...v,
        {
          role: "assistant",
          content: result.answer,
          products: result.products || [],
          sources: result.sources || [],
          model: result.analysis_is_model_generated,
        },
      ]);
    } catch (e) {
      const err = e as {
        name?: string;
        status?: number;
        code?: string;
        message?: string;
        resetsAt?: string;
      };
      if (err.name === "AbortError") {
        setRetryAction({ message, chatId: actionChatId, key });
        setError(
          "Request stopped. Your message is still here and can be retried.",
        );
        return;
      }
      setRetryAction({ message, chatId: actionChatId, key });
      setQuotaBlocked(err.code === "daily_quota_exhausted");
      const msg = err.message || "Waza couldn’t complete that request.";
      setError(
        err.code === "daily_quota_exhausted"
          ? `${msg}${err.resetsAt ? ` Resets ${new Date(err.resetsAt).toLocaleString()}.` : ""}`
          : msg,
      );
      if (err.status === 401) {
        clearAuth();
        setSignedIn(false);
      }
    } finally {
      setBusy(false);
      setProgress([]);
      abortRef.current = null;
    }
  };
  const submitLink = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setQuotaBlocked(false);
    setAnalysis(null);
    const value = url.trim();
    let parsed: URL;
    try {
      parsed = new URL(value);
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password ||
        parsed.port ||
        ![
          "jumia.co.ke",
          "www.jumia.co.ke",
          "kilimall.co.ke",
          "www.kilimall.co.ke",
          "jiji.co.ke",
          "www.jiji.co.ke",
        ].includes(parsed.hostname.toLowerCase())
      )
        throw new Error(
          "Use an http(s) link from Jumia Kenya, Kilimall or Jiji. Other sites aren’t supported.",
        );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Enter a valid marketplace product link.",
      );
      return;
    }
    if (question.length > 1200) {
      setError("Keep your question under 1,200 characters.");
      return;
    }
    setUrl(parsed.href);
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(["Sending product link for analysis"]);
    try {
      const result = await analyzeProduct(
        parsed.href,
        question.trim(),
        controller.signal,
      );
      setQuota(result.quota);
      setAnalysis({
        message: result.message,
        status: result.status,
        sources: result.sources || [],
      });
    } catch (e) {
      const err = e as {
        name?: string;
        status?: number;
        code?: string;
        message?: string;
        resetsAt?: string;
      };
      if (err.name !== "AbortError") {
        setQuotaBlocked(err.code === "daily_quota_exhausted");
        setError(err.message || "This link could not be analyzed.");
        if (err.status === 401) {
          clearAuth();
          setSignedIn(false);
        }
      }
    } finally {
      setBusy(false);
      setProgress([]);
      abortRef.current = null;
    }
  };
  const openChat = async (id: string) => {
    setHistoryError("");
    try {
      const chat = await getChat(id);
      setChatId(chat.id);
      setTurns(
        (chat.messages || []).map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      );
      setHistoryOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setHistoryError(
        "This chat couldn’t be opened. It may have been removed.",
      );
    }
  };
  const removeChat = async (id: string) => {
    try {
      await deleteChat(id);
      setChats((v) => v.filter((c) => c.id !== id));
      if (chatId === id) {
        setChatId(null);
        setTurns([]);
      }
    } catch {
      setHistoryError("Chat couldn’t be deleted. Please retry.");
    }
  };
  const install = async () => {
    if (installPrompt) {
      const prompt = installPrompt as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: string }>;
      };
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setInstallPrompt(null);
      } else setInstallPrompt(null);
    } else setInstallHelp(true);
  };
  const endChat = () => {
    setChatId(null);
    setTurns([]);
    setQuery("");
    setError("");
    setRetryAction(null);
    setAnalysis(null);
    setProgress([]);
    setActiveTab("ask");
    setHistoryOpen(false);
  };

  return (
    <>
      {googleClientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={initializeGoogle}
        />
      )}
      {offline && (
        <div className="offline" role="status">
          <Icon name="wifi" /> You’re offline. Searches need a connection.{" "}
          <button onClick={() => window.location.reload()}>
            Retry connection
          </button>
        </div>
      )}
      <header className="topbar">
        <div className="nav-inner">
          <Logo />
          <nav
            className={mobileOpen ? "nav-links open" : "nav-links"}
            aria-label="Main navigation"
          >
            <a href="#how" onClick={() => setMobileOpen(false)}>
              How it works
            </a>
            <a href="#about" onClick={() => setMobileOpen(false)}>
              About Waza
            </a>
            <a
              href="#search"
              className="mobile-only"
              onClick={() => {
                setMobileOpen(false);
                document.getElementById("query")?.focus();
              }}
            >
              Start a search
            </a>
          </nav>
          <div className="nav-actions">
            <div className="quota-pill" aria-live="polite">
              {quota
                ? `${quota.remaining} of ${quota.limit} free requests`
                : signedIn
                  ? "Free account"
                  : "Quota shown after first search"}
            </div>
            {signedIn ? (
              <>
                <button
                  className="button button-outline button-small hide-mobile"
                  onClick={showHistory}
                >
                  My chats
                </button>
                <button
                  className="avatar"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => {
                    clearAuth();
                    setSignedIn(false);
                    setQuota(null);
                    setChats([]);
                    setChatId(null);
                    setTurns([]);
                  }}
                >
                  W
                </button>
              </>
            ) : (
              <button
                className="button button-primary button-small"
                onClick={() =>
                  document
                    .getElementById("signin")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Sign in
              </button>
            )}
            <button
              className="icon-button menu-button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              <Icon name={mobileOpen ? "close" : "menu"} />
            </button>
          </div>
        </div>
      </header>
      <main id="home">
        <section className="hero wrap">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" /> SHOP SMARTER IN KENYA
            </span>
            <h1>
              Find the right choice,
              <br className="desktop-break" /> with a little more clarity.
            </h1>
            <p>
              Compare listings, prices, delivery details and available buyer
              feedback in one place.
            </p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-sun" />
            <div className="art-orbit orbit-a" />
            <div className="art-orbit orbit-b" />
            <div className="art-bag">
              <Icon name="bag" />
            </div>
            <div className="art-star">
              <Icon name="spark" />
            </div>
            <div className="art-caption">
              Better questions.
              <br />
              Better-informed buys.
            </div>
          </div>
          <div className="search-panel" id="search">
            <div
              className="search-tabs"
              role="tablist"
              aria-label="Shopping task"
            >
              <button
                role="tab"
                aria-selected={activeTab === "ask"}
                className={activeTab === "ask" ? "tab active" : "tab"}
                onClick={() => setActiveTab("ask")}
              >
                <Icon name="search" /> Ask Waza
              </button>
              <button
                role="tab"
                aria-selected={activeTab === "link"}
                className={activeTab === "link" ? "tab active" : "tab"}
                onClick={() => setActiveTab("link")}
              >
                <Icon name="link" /> Check a product link
              </button>
            </div>
            {activeTab === "ask" ? (
              <form ref={formRef} onSubmit={send} className="search-form">
                <label className="sr-only" htmlFor="query">
                  What are you shopping for?
                </label>
                <textarea
                  id="query"
                  rows={2}
                  maxLength={1200}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find me a reliable programming laptop under KSh 70,000"
                  disabled={busy}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <div className="search-bottom">
                  <span>
                    Possible sources: Jumia, Kilimall &amp; Jiji; availability
                    varies
                  </span>
                  <button
                    className="button button-primary submit-button"
                    type="submit"
                    disabled={busy || !query.trim()}
                  >
                    {busy ? "Working…" : "Ask Waza"}
                    <Icon name="arrow" />
                  </button>
                </div>
              </form>
            ) : (
              <form className="link-form" onSubmit={submitLink}>
                <label htmlFor="product-url">Product page link</label>
                <input
                  id="product-url"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.jumia.co.ke/product-name.html"
                  required
                />
                <label htmlFor="product-question">
                  What would you like to know?{" "}
                  <span className="muted">(optional)</span>
                </label>
                <input
                  id="product-question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={1200}
                  placeholder="Is this good value?"
                />
                <button
                  className="button button-primary submit-button"
                  type="submit"
                  disabled={busy || !url.trim()}
                >
                  {busy ? "Checking…" : "Check this link"}
                  <Icon name="arrow" />
                </button>
                <p className="microcopy">
                  Supported links: Jumia Kenya, Kilimall and Jiji. Waza sends
                  the link to its API for validation.
                </p>
              </form>
            )}
            <div className="examples">
              <span>Try asking</span>
              <button
                onClick={() => {
                  setActiveTab("ask");
                  setQuery("A durable phone for under KSh 30,000");
                  document.getElementById("query")?.focus();
                }}
              >
                A phone under KSh 30,000
              </button>
              <button
                onClick={() => {
                  setActiveTab("ask");
                  setQuery("Compare wireless headphones for commuting");
                  document.getElementById("query")?.focus();
                }}
              >
                Wireless headphones
              </button>
            </div>
          </div>
        </section>

        {(error || busy || turns.length > 0 || analysis) && (
          <section
            className="results wrap"
            aria-live="polite"
            aria-label="Shopping conversation"
          >
            <div className="results-head">
              <div>
                <span className="eyebrow">YOUR WAZA SESSION</span>
                <h2>
                  {busy
                    ? "Checking what’s available"
                    : turns.length
                      ? "Your shopping conversation"
                      : analysis
                        ? "Product link check"
                        : ""}
                </h2>
              </div>
              {turns.length > 0 && (
                <button className="text-button" onClick={endChat}>
                  <Icon name="plus" /> New chat
                </button>
              )}
            </div>
            {error && (
              <div className="alert alert-error" role="alert">
                <span className="alert-icon">!</span>
                <div>
                  <strong>We couldn’t finish that request</strong>
                  <p>{error}</p>
                  {quotaBlocked && !signedIn && (
                    <button
                      className="text-button"
                      onClick={() =>
                        document
                          .getElementById("signin")
                          ?.scrollIntoView({ behavior: "smooth" })
                      }
                    >
                      Sign in to continue
                    </button>
                  )}
                  {retryAction && !quotaBlocked && (
                    <button
                      className="text-button"
                      onClick={() => send(undefined, retryAction.key)}
                    >
                      Retry this request
                    </button>
                  )}
                  {!navigator.onLine && (
                    <button
                      className="text-button"
                      onClick={() => window.location.reload()}
                    >
                      Retry connection
                    </button>
                  )}
                </div>
              </div>
            )}
            {busy && (
              <div className="progress-card" role="status" aria-live="polite">
                <span className="spinner" />
                <div>
                  <strong>Waza is working on your request</strong>
                  <div className="progress-events" ref={progressRef}>
                    {progress.length ? (
                      progress.map((p, i) => <span key={`${p}-${i}`}>{p}</span>)
                    ) : (
                      <span>Connecting securely to Waza…</span>
                    )}
                  </div>
                </div>
                <button
                  className="text-button"
                  onClick={() => abortRef.current?.abort()}
                >
                  Stop
                </button>
              </div>
            )}
            {analysis && (
              <div className="analysis-card">
                <div className="analysis-top">
                  <span className="status-tag">
                    <span className="status-dot" />
                    {sourceLabel(analysis.status)}
                  </span>
                  <h3>Link received</h3>
                </div>
                <p>{analysis.message}</p>
                <a
                  href={analysis.message ? url : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="external-link"
                >
                  Open product page <span aria-hidden="true">↗</span>
                </a>
                <SourceList sources={analysis.sources} />
              </div>
            )}
            {turns.map((turn, index) => (
              <article
                className={`turn turn-${turn.role}`}
                key={`${index}-${turn.role}`}
              >
                <div className="turn-avatar">
                  {turn.role === "user" ? (
                    "You"
                  ) : (
                    <span className="mini-mark">
                      <Icon name="bag" />
                    </span>
                  )}
                </div>
                <div className="turn-content">
                  <div className="turn-label">
                    {turn.role === "user" ? "You" : "Waza"}
                  </div>
                  <p>{turn.content}</p>
                  {turn.products?.length ? (
                    <>
                      <div className="comparison-caption">
                        <strong>
                          {turn.products.length} listing
                          {turn.products.length === 1 ? "" : "s"} returned by
                          available sources
                        </strong>
                        <span>Check each listing for current details</span>
                      </div>
                      <div className="product-grid">
                        {turn.products.map((p, i) => (
                          <ProductCard
                            product={p}
                            index={i}
                            key={`${p.marketplace}-${p.title}-${i}`}
                          />
                        ))}
                      </div>
                    </>
                  ) : null}
                  {turn.sources?.length ? (
                    <SourceList sources={turn.sources} />
                  ) : null}
                  {turn.role === "assistant" && (
                    <p className="trust-note">
                      {turn.model
                        ? "Waza-generated summary based on returned source data. Verify details on the seller’s page."
                        : "Source details are shown above. Confirm current details with the seller before buying."}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

        <section className="trust-strip wrap">
          <div>
            <span className="trust-icon">
              <Icon name="spark" />
            </span>
            <p>
              <strong>Clear about what we can check</strong>
              <br />
              Marketplace and feedback availability can vary. Waza does not
              guarantee seller claims.
            </p>
          </div>
          <span className="trust-sep" />
          <div>
            <span className="trust-icon orange">
              <Icon name="bag" />
            </span>
            <p>
              <strong>Your first search is open</strong>
              <br />
              Start without an account. Sign in if you want saved conversations.
            </p>
          </div>
        </section>
        <section className="how-section wrap" id="how">
          <div className="section-heading">
            <span className="eyebrow">A SIMPLE WAY TO START</span>
            <h2>How it works</h2>
            <p>Useful context for a more confident shopping decision.</p>
          </div>
          <div className="steps">
            <article>
              <span className="step-num">01</span>
              <div className="step-icon">
                <Icon name="search" />
              </div>
              <h3>Tell us what you need</h3>
              <p>
                Ask in your own words, or share a product link from a supported
                marketplace.
              </p>
            </article>
            <article>
              <span className="step-num">02</span>
              <div className="step-icon">
                <Icon name="bag" />
              </div>
              <h3>See available details</h3>
              <p>
                Waza reports what its configured sources return, including
                unavailable information.
              </p>
            </article>
            <article>
              <span className="step-num">03</span>
              <div className="step-icon">
                <Icon name="spark" />
              </div>
              <h3>Compare and decide</h3>
              <p>
                Review the listing and seller page yourself before making a
                purchase.
              </p>
            </article>
          </div>
        </section>
        <section className="about-section" id="about">
          <div className="about-inner wrap">
            <div>
              <span className="eyebrow">ABOUT WAZA</span>
              <h2>A calmer way to compare.</h2>
            </div>
            <div>
              <p>
                Waza is a shopping assistant for Kenya. It brings available
                product details together so you can compare options with less
                guesswork.
              </p>
              <p>
                Source coverage changes. A missing price, delivery detail or
                buyer review means it was not available to Waza for that
                response. Marketplace listings and seller statements can change,
                and Waza cannot guarantee their accuracy.
              </p>
              <p>
                We don’t offer a paid plan in this version. Anonymous daily
                limits and reset times come from the Waza API.
              </p>
              <a href="mailto:devzolet@gmail.com" className="contact-link">
                Questions or feedback? Contact Waza <Icon name="arrow" />
              </a>
            </div>
          </div>
        </section>
        <section className="signin-section wrap" id="signin">
          <div>
            <span className="eyebrow">KEEP YOUR SHOPPING NOTES</span>
            <h2>
              {signedIn
                ? "Your chats are ready when you are."
                : "Save your conversations"}
            </h2>
            <p>
              Sign in with Google to keep chats and continue them later. Your
              first anonymous search doesn’t need sign-in.
            </p>
          </div>
          {signedIn ? (
            <button className="button button-primary" onClick={showHistory}>
              View my chats <Icon name="arrow" />
            </button>
          ) : googleClientId ? (
            <div ref={googleRef} className="google-button" />
          ) : (
            <div className="signin-unavailable" role="note">
              Google sign-in will appear when a client ID is configured.
            </div>
          )}
        </section>
        <section className="install-section wrap">
          <div className="install-icon">
            <Icon name="bag" />
          </div>
          <div>
            <h2>Take Waza with you</h2>
            <p>
              Install Waza for quick access. Searches still need an internet
              connection.
            </p>
          </div>
          <button
            className="button button-outline"
            onClick={install}
            disabled={installed}
          >
            {installed ? "Installed" : "Install app"}
            <Icon name="arrow" />
          </button>
        </section>
      </main>
      <footer className="footer">
        <div className="footer-inner wrap">
          <Logo />
          <p>Thoughtful shopping starts with good information.</p>
          <nav aria-label="Legal and support">
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/sources">Sources</a>
            <a href="mailto:devzolet@gmail.com">Contact</a>
          </nav>
          <span className="copyright">© 2026 Waza</span>
        </div>
      </footer>
      {historyOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setHistoryOpen(false);
          }}
        >
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-title"
            onKeyDown={(e) => trapDialogKey(e, () => setHistoryOpen(false))}
          >
            <div className="dialog-head">
              <div>
                <span className="eyebrow">YOUR ACCOUNT</span>
                <h2 id="history-title">Saved chats</h2>
              </div>
              <button
                className="icon-button"
                aria-label="Close saved chats"
                autoFocus
                onClick={() => setHistoryOpen(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            {historyError && (
              <div className="alert alert-error" role="alert">
                {historyError}
                <button onClick={showHistory}>Retry</button>
              </div>
            )}
            <div className="chat-list">
              {chats.length ? (
                chats.map((c) => (
                  <div className="chat-row" key={c.id}>
                    <button
                      className="chat-open"
                      onClick={() => openChat(c.id)}
                    >
                      <strong>{c.title || "Shopping chat"}</strong>
                      <span>
                        Updated {new Date(c.updated_at).toLocaleDateString()}
                      </span>
                    </button>
                    <button
                      className="text-button delete-button"
                      onClick={() => removeChat(c.id)}
                    >
                      Delete
                    </button>
                  </div>
                ))
              ) : !historyError ? (
                <div className="empty-state">
                  <span className="empty-mark">
                    <Icon name="bag" />
                  </span>
                  <h3>No saved chats yet</h3>
                  <p>
                    Once you start a conversation while signed in, it will show
                    up here.
                  </p>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      )}
      {installHelp && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInstallHelp(false);
          }}
        >
          <section
            className="dialog install-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            onKeyDown={(e) => trapDialogKey(e, () => setInstallHelp(false))}
          >
            <div className="dialog-head">
              <div>
                <span className="eyebrow">INSTALL WAZA</span>
                <h2 id="install-title">Add Waza to your home screen</h2>
              </div>
              <button
                className="icon-button"
                aria-label="Close install instructions"
                autoFocus
                onClick={() => setInstallHelp(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <p className="install-platform">
              {/iphone|ipad|ipod/i.test(navigator.userAgent)
                ? "On iPhone or iPad: open this page in Safari, tap the Share button, then choose “Add to Home Screen.”"
                : "In your browser menu, choose “Install Waza” or “Add to Home screen” if available."}
            </p>
            <p className="muted">
              This browser doesn’t provide an install prompt here. You can keep
              using Waza in this tab.
            </p>
          </section>
        </div>
      )}
    </>
  );
}

function SourceList({ sources }: { sources: SourceStatus[] }) {
  if (!sources.length) return null;
  return (
    <div className="sources-box">
      <strong>Source availability</strong>
      <div className="source-items">
        {sources.map((s, i) => (
          <div className="source-row" key={`${s.source}-${i}`}>
            <span
              className={`source-indicator ${s.status === "available" ? "available" : "unavailable"}`}
              aria-hidden="true"
            />
            {s.source}
            <span className="source-state">{sourceLabel(s.status)}</span>
            {s.detail && <span className="source-detail">{s.detail}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
function ProductCard({
  product: p,
  index,
}: {
  product: Product;
  index: number;
}) {
  const feedback = p.feedback || "No previous buyers feedback on this product.";
  let safeLink: URL | null = null;
  try {
    if (p.url) {
      const parsed = new URL(p.url);
      if (
        parsed.protocol === "https:" &&
        [
          "jumia.co.ke",
          "www.jumia.co.ke",
          "kilimall.co.ke",
          "www.kilimall.co.ke",
          "jiji.co.ke",
          "www.jiji.co.ke",
        ].includes(parsed.hostname.toLowerCase())
      )
        safeLink = parsed;
    }
  } catch {}
  return (
    <article className="product-card">
      <div className="product-image" aria-hidden="true">
        <div className="product-art-icon">
          <Icon name="bag" />
        </div>
        <span className="market-chip">{p.marketplace}</span>
      </div>
      <div className="product-body">
        <span className={index === 0 ? "pick-badge" : "product-index"}>
          {index === 0 ? "Returned option 1" : `Returned option ${index + 1}`}
        </span>
        <h3>{p.title}</h3>
        {p.description && (
          <p className="product-description">{p.description}</p>
        )}
        {p.specifications && Object.keys(p.specifications).length > 0 && (
          <dl className="spec-list">
            {Object.entries(p.specifications)
              .slice(0, 4)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        )}
        <div className="price-row">
          <strong>{money(p.price, p.currency)}</strong>
          <span>
            {p.delivery_cost != null
              ? `Delivery ${money(p.delivery_cost, p.currency)}`
              : "Delivery not listed"}
          </span>
        </div>
        {p.seller && <p className="seller-line">Seller: {p.seller}</p>}
        {p.rating != null && (
          <p className="rating-line">
            {p.rating.toFixed(1)} / 5 rating{" "}
            <span>Rating source details may vary</span>
          </p>
        )}
        <p
          className={
            feedback.toLowerCase().includes("no previous") ||
            feedback.toLowerCase().includes("unavailable")
              ? "feedback-line unavailable-text"
              : "feedback-line"
          }
        >
          {feedback}
        </p>
        {p.recommendation && (
          <p className="recommendation">{p.recommendation}</p>
        )}
        {p.price_basis && (
          <p className="basis">Comparison basis: {p.price_basis}</p>
        )}
        <div className="product-actions">
          {safeLink ? (
            <a
              className="external-link"
              href={safeLink.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              View listing <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <span className="disabled-link">Listing link unavailable</span>
          )}
        </div>
      </div>
    </article>
  );
}

function trapDialogKey(
  event: React.KeyboardEvent<HTMLElement>,
  close: () => void,
) {
  if (event.key === "Escape") {
    close();
    return;
  }
  if (event.key !== "Tab") return;
  const items = event.currentTarget.querySelectorAll<HTMLElement>(
    'button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])',
  );
  if (!items.length) return;
  const first = items[0],
    last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
