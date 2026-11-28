export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl px-6 py-24">
      <h1 className="text-3xl font-semibold tracking-[-0.03em]">Nothing here</h1>
      <p className="mt-3 leading-relaxed text-muted-foreground">This page doesn&rsquo;t exist.</p>
      <a className="mt-6 inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-secondary" href="/">Back home</a>
    </section>
  );
}
