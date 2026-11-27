import type { Metadata, Viewport } from "next";
import "./globals.css";
import { appUrl } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "Run on boat", template: "%s · Run on boat" },
  description:
    "A one-click button for GitHub READMEs. Anyone who clicks it gets the repo running in a boat sandbox on their own account, with a live URL.",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "Run on boat",
    description: "One click from a README to a live app in your own boat sandbox.",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Run on boat", creator: "@be_arsh" },
};

export const viewport: Viewport = { themeColor: "#070b14", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <a href="/" className="brand">
            <img src="/icon.svg" alt="" width={22} height={22} />
            <span>Run on boat</span>
          </a>
          <nav>
            <a href="/#how">How it works</a>
            <a href="/#config">Config</a>
            <a href="https://github.com/SoulSniper-V2/run-on-boat">GitHub</a>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="foot">
          <span>
            Built by <a href="https://x.com/be_arsh">@be_arsh</a> with Sign in with boat ·{" "}
            <a href="https://github.com/SoulSniper-V2/run-on-boat">source</a>
          </span>
          <span className="muted">An independent project, not made by boat.</span>
        </footer>
      </body>
    </html>
  );
}
