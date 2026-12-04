import Link from "next/link";
export const metadata = { title: "Privacy" };
export default function Privacy() {
  return (
    <>
      <main className="policy-wrap">
        <Link className="policy-back" href="/">
          ← Back to Waza
        </Link>
        <span className="eyebrow">YOUR INFORMATION</span>
        <h1>Privacy at Waza</h1>
        <p className="lead">
          A clear summary of the information this app handles.
        </p>
        <h2>Shopping requests</h2>
        <p>
          When you send a request or product link, Waza sends it to the Waza API
          to provide the response. The API may process request content with
          configured services. Avoid sharing sensitive personal information in a
          shopping request.
        </p>
        <h2>Anonymous sessions</h2>
        <p>
          The API issues an anonymous session token so it can apply your daily
          request quota and continue an anonymous conversation. This browser
          stores that token locally. It is not a sign-in credential.
        </p>
        <h2>Sign-in and saved chats</h2>
        <p>
          If you choose Google sign-in, Google provides an ID token that Waza
          exchanges with its API. The API returns a bearer session token, which
          this app keeps in session storage for the current browser session.
          Signed-in chats are stored by the API. Sign out to remove the session
          token from this browser.
        </p>
        <h2>Local storage and offline use</h2>
        <p>
          Waza stores only the anonymous session token in local storage. The
          service worker may cache app icons and static files. It does not cache
          API responses, shopping requests, results, chats or authentication
          tokens. Searches require a network connection.
        </p>
        <h2>Questions</h2>
        <p>
          For privacy questions, contact{" "}
          <a href="mailto:devzolet@gmail.com">devzolet@gmail.com</a>. Specific
          retention and deletion practices depend on the Waza API deployment.
        </p>
      </main>
      <PolicyFooter />
    </>
  );
}
function PolicyFooter() {
  return (
    <footer className="policy-footer">
      © 2026 Waza · <Link href="/terms">Terms</Link> ·{" "}
      <Link href="/sources">Source information</Link>
    </footer>
  );
}
