export const metadata = { title: "Not connected yet", robots: { index: false } };

export default function Setup() {
  return (
    <section className="panel" style={{ marginTop: 40, maxWidth: 640, marginInline: "auto" }}>
      <h2>Not connected to boat yet</h2>
      <p className="muted">
        This deployment does not have its boat OAuth app keys yet, so sign in is off. Check back soon.
      </p>
      <a className="btn secondary" href="/">Back</a>
    </section>
  );
}
