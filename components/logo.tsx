// The pixel sailboat from the badge, drawn in currentColor.
export const SAIL_PATH =
  "M6 0h1v1h-1zM6 1h2v1h-2zM4 2h1v1h-1zM6 2h3v1h-3zM3 3h2v1h-2zM6 3h4v1h-4zM3 4h2v1h-2zM6 4h5v1h-5zM2 5h3v1h-3zM6 5h5v1h-5zM2 6h3v1h-3zM6 6h6v1h-6zM0 8h12v1h-12zM1 9h10v1h-10z";

export function Sail({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size * 2}
      height={(size * 2 * 10) / 12}
      viewBox="0 0 12 10"
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
    >
      <path d={SAIL_PATH} fill="currentColor" />
    </svg>
  );
}

export function Logo() {
  return (
    <a href="/" className="group flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
      <span className="grid size-7 place-items-center rounded-[6px] bg-primary text-primary-foreground">
        <Sail size={8} />
      </span>
      <span className="text-[15px]">Run on boat</span>
    </a>
  );
}
