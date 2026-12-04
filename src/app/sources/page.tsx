import Link from "next/link";
export const metadata = { title: "Source information" };
export default function Sources() {
  return (
    <>
      <main className="policy-wrap">
        <Link className="policy-back" href="/">
          ← Back to Waza
        </Link>
        <span className="eyebrow">WHAT WAZA CAN CHECK</span>
        <h1>Source information</h1>
        <p className="lead">
          A source is only shown as checked when the Waza API reports it.
        </p>
        <h2>Marketplace results</h2>
        <p>
          The API currently lists Jumia, Kilimall and Jiji as marketplace
          providers. Whether each source returns live listings depends on the
          API deployment and its working integrations. An unavailable status
          means Waza did not receive usable information from that provider.
        </p>
        <h2>Buyer feedback</h2>
        <p>
          Feedback is shown only when the API provides it. Where there is no
          previous feedback, Waza can display “No previous buyers feedback on
          this product.” This is not a rating.
        </p>
        <h2>Product links</h2>
        <p>
          The API accepts http or https URLs from Jumia Kenya, Kilimall and
          Jiji. In the current implementation, the API validates a supported
          link but reports live listing fetch as unavailable. Waza does not
          fetch arbitrary links from your browser.
        </p>
        <h2>Generated summaries</h2>
        <p>
          When a response indicates that its summary was model-generated, treat
          it as a summary of available evidence, not an independent
          verification. Confirm important details with the seller.
        </p>
        <p>
          For questions, contact{" "}
          <a href="mailto:devzolet@gmail.com">devzolet@gmail.com</a>.
        </p>
      </main>
      <footer className="policy-footer">
        © 2026 Waza · <Link href="/privacy">Privacy</Link> ·{" "}
        <Link href="/terms">Terms</Link>
      </footer>
    </>
  );
}
