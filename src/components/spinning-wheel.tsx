import { cn } from "@/lib/utils";

type WheelItem = {
  key: string;
  id: string;
  label: string;
  enabled: boolean;
};

type SpinningWheelProps = {
  items: WheelItem[];
  activeIndex: number;
  itemHeight: number;
  visibleCount: number;
  spinning: boolean;
  durationMs: number;
};

const SPIN_BEZIER = "cubic-bezier(0.15, 0.85, 0.25, 1)";

const clampVisibleCount = (count: number) => (count % 2 === 0 ? count + 1 : count);

export function SpinningWheel({
  items,
  activeIndex,
  itemHeight,
  visibleCount,
  spinning,
  durationMs,
}: SpinningWheelProps) {
  const adjustedVisible = clampVisibleCount(visibleCount);
  const containerHeight = adjustedVisible * itemHeight;
  const centerOffset = Math.floor(adjustedVisible / 2) * itemHeight;
  const translateY = centerOffset - activeIndex * itemHeight;

  const transition = spinning
    ? `transform ${durationMs}ms ${SPIN_BEZIER}`
    : "none";

  return (
    <div className="relative w-full">
      <div
        className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-lg"
        style={{ height: `${containerHeight}px` }}
      >
        <ul
          className="relative w-full"
          style={{
            transform: `translate3d(0, ${translateY}px, 0)`,
            transition,
          }}
        >
          {items.map((item, index) => {
            const isActive = index === activeIndex;

            return (
              <li
                key={item.key}
                className={cn(
                  "flex h-full items-center justify-center px-6 text-center uppercase tracking-[0.2em]",
                  "transition-colors",
                  item.enabled
                    ? "text-foreground"
                    : "text-muted-foreground/50",
                  "text-sm opacity-60",
                )}
                style={{
                  height: `${itemHeight}px`,
                  lineHeight: `${itemHeight}px`,
                }}
              >
                <span className="truncate">
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/80 via-transparent to-background/80" />
        <div
          className="pointer-events-none absolute inset-x-3 top-1/2 z-10 -translate-y-1/2 rounded-xl border border-border/70"
          style={{ height: `${itemHeight}px` }}
        />
      </div>
    </div>
  );
}

export type { WheelItem as SpinningWheelItem };
