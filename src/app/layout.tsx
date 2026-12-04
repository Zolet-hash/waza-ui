import type { Metadata, Viewport } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: { default: "Waza — shop with more confidence", template: "%s · Waza" },
  description:
    "Compare product listings, prices, delivery details and available buyer feedback across Kenyan marketplaces.",
  applicationName: "Waza",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/waza-mark.svg", apple: "/icon-192.png" },
  openGraph: {
    title: "Waza — shop with more confidence",
    description: "Compare product listings across Kenyan marketplaces.",
    type: "website",
  },
};
export const viewport: Viewport = {
  themeColor: "#116b4b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));`,
          }}
        />
      </body>
    </html>
  );
}
