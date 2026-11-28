import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";
import { Logo } from "@/components/logo";
import { THEME_SCRIPT, ThemeToggle } from "@/components/theme-toggle";
import { appUrl } from "@/lib/config";
import { cn } from "@/lib/utils";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "Run on boat: one-click run button for READMEs", template: "%s · Run on boat" },
  description:
    "Put a Run on boat button in your README. Whoever clicks it gets your repo cloned, started and served on a live URL, in a boat sandbox on their own account.",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "Run on boat",
    description: "Let anyone run your repo in one click, in a boat sandbox on their own account.",
    type: "website",
  },
  twitter: { card: "summary", title: "Run on boat", creator: "@be_arsh" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf6" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1226" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={cn(sans.variable, mono.variable, "font-sans")}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-svh flex-col">
        <header className="relative z-20">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
            <Logo />
            <nav className="flex items-center gap-1 text-sm">
              <a className="hidden rounded-md px-3 py-2 text-muted-foreground transition-colors hover:text-foreground sm:block" href="/#how">
                How it works
              </a>
              <a className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:text-foreground" href="https://github.com/SoulSniper-V2/run-on-boat">
                GitHub
              </a>
              <ThemeToggle />
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-primary"><SailMark /></span>
              <span>
                Made by <a className="text-foreground underline-offset-4 hover:underline" href="https://x.com/be_arsh">@be_arsh</a> on{" "}
                <a className="text-foreground underline-offset-4 hover:underline" href="https://boat.dev">boat</a>. An independent project, not made by boat.
              </span>
            </div>
            <a className="underline-offset-4 hover:text-foreground hover:underline" href="https://github.com/SoulSniper-V2/run-on-boat">
              Source on GitHub
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}

function SailMark() {
  return (
    <svg width="18" height="15" viewBox="0 0 12 10" shapeRendering="crispEdges" aria-hidden>
      <path fill="currentColor" d="M6 0h1v1h-1zM6 1h2v1h-2zM4 2h1v1h-1zM6 2h3v1h-3zM3 3h2v1h-2zM6 3h4v1h-4zM3 4h2v1h-2zM6 4h5v1h-5zM2 5h3v1h-3zM6 5h5v1h-5zM2 6h3v1h-3zM6 6h6v1h-6zM0 8h12v1h-12zM1 9h10v1h-10z" />
    </svg>
  );
}
