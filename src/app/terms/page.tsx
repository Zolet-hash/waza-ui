import Link from "next/link";
export const metadata = { title: "Terms" };
export default function Terms() {
  return (
    <>
      <main className="policy-wrap">
        <Link className="policy-back" href="/">
          ← Back to Waza
        </Link>
        <span className="eyebrow">USING WAZA</span>
        <h1>Terms of use</h1>
        <p className="lead">
          Waza helps you compare information. Your purchase remains your
          decision.
        </p>
        <h2>Information may be incomplete</h2>
        <p>
          Marketplace availability, prices, delivery details, seller information
          and buyer feedback can change or be unavailable. Waza does not
          guarantee seller statements, listing accuracy, product quality,
          delivery, or the availability of any source.
        </p>
        <h2>Check the seller’s listing</h2>
        <p>
          Review the current product page, seller details, price, delivery terms
          and return conditions before you buy. Product links open the
          marketplace directly in a new tab.
        </p>
        <h2>Availability and limits</h2>
        <p>
          Waza depends on its API and configured providers. Searches may fail or
          return partial results. Daily limits and reset times are determined by
          the API. No paid plan is offered in this version.
        </p>
        <h2>Contact</h2>
        <p>
          Questions about these terms can be sent to{" "}
          <a href="mailto:devzolet@gmail.com">devzolet@gmail.com</a>.
        </p>
      </main>
      <footer className="policy-footer">
        © 2026 Waza · <Link href="/privacy">Privacy</Link> ·{" "}
        <Link href="/sources">Source information</Link>
      </footer>
    </>
  );
}
