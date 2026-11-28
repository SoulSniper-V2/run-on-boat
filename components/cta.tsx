"use client";

import { useRef } from "react";

import { Wake } from "@/components/wake";

export function Cta() {
  const boat = useRef<HTMLAnchorElement>(null);
  const text = useRef<HTMLHeadingElement>(null);
  return (
    <section className="relative isolate overflow-hidden border-t">
      <Wake boat={boat} clear={text} heading={0.08} reach={0.5} ambient={0.3} intensity={0.85} edge={0.22} pad={20} className="-z-10" />
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-10 px-6 py-24 md:flex-row md:items-center md:justify-between md:py-32">
        <h2 ref={text} className="max-w-md text-3xl font-semibold tracking-[-0.03em] text-balance">
          Ship the button with your next README edit.
        </h2>
        <a
          ref={boat}
          href="#button"
          className="ml-auto inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_10px_28px_-12px_color-mix(in_oklch,var(--primary)_70%,transparent)] transition-[filter] hover:brightness-110 md:ml-0"
        >
          Get the button
        </a>
      </div>
    </section>
  );
}
