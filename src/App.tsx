import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import confetti from "canvas-confetti";
import { Plus, Sparkles, Trash2 } from "lucide-react";

import {
  SpinningWheel,
  type SpinningWheelItem,
} from "@/components/spinning-wheel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Item = {
  id: string;
  label: string;
  enabled: boolean;
};

const BASE_LOOP_COUNT = 60;
const MIN_FULL_ROUNDS = 4;
const SPIN_DURATION_MS = 5000;
const WHEEL_VISIBLE_COUNT = 9;
const WHEEL_ITEM_HEIGHT = 56;

const DEFAULT_ITEMS: Item[] = [
  { id: "item-1", label: "Саша", enabled: true },
  { id: "item-2", label: "Никита", enabled: true },
  { id: "item-3", label: "Кирилл", enabled: true },
  { id: "item-4", label: "Дима", enabled: true },
  { id: "item-5", label: "Арсений", enabled: true },
  { id: "item-6", label: "Иван Шумилин", enabled: true },
  { id: "item-7", label: "Иван Можейко", enabled: true },
];

type WheelData = {
  items: SpinningWheelItem[];
  indexById: Map<string, number[]>;
  defaultIndex: number;
};

const buildWheelData = (items: Item[]): WheelData => {
  const enabledItems = items.filter((item) => item.enabled);
  const spinnerItems: SpinningWheelItem[] = [];
  const indexById = new Map<string, number[]>();

  if (enabledItems.length === 0) {
    return { items: spinnerItems, indexById, defaultIndex: 0 };
  }

  const loopCount = Math.max(
    BASE_LOOP_COUNT,
    MIN_FULL_ROUNDS * enabledItems.length * 3,
  );

  for (let loop = 0; loop < loopCount; loop++) {
    enabledItems.forEach((item) => {
      const index = spinnerItems.length;
      spinnerItems.push({
        key: `${item.id}::${loop}`,
        id: item.id,
        label: item.label,
        enabled: item.enabled,
      });

      if (!indexById.has(item.id)) {
        indexById.set(item.id, []);
      }
      indexById.get(item.id)!.push(index);
    });
  }

  const firstId = enabledItems[0]?.id;
  const defaultIndex =
    firstId && indexById.get(firstId)?.length
      ? findBalancedIndex(indexById.get(firstId)!, spinnerItems.length)
      : 0;

  return { items: spinnerItems, indexById, defaultIndex };
};

const findForwardIndex = (
  indexes: number[] | undefined,
  startIndex: number,
  minSteps: number,
): number => {
  if (!indexes?.length) return -1;

  const desiredIndex = startIndex + minSteps;
  let fallback = -1;

  for (const index of indexes) {
    if (index <= startIndex) continue;
    if (fallback === -1) {
      fallback = index;
    }
    if (index >= desiredIndex) {
      return index;
    }
  }

  return fallback;
};

const findBalancedIndex = (indexes: number[], totalLength: number): number => {
  if (!indexes.length) return 0;
  const midPoint = Math.floor(totalLength / 2);

  let bestIndex = indexes[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  indexes.forEach((index) => {
    const distance = Math.abs(index - midPoint);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });

  return bestIndex;
};

const findClosestIndex = (
  indexes: number[],
  targetIndex: number,
  totalLength: number,
): number => {
  if (!indexes.length) return targetIndex;
  if (indexes.includes(targetIndex)) return targetIndex;

  let bestIndex = indexes[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  indexes.forEach((index) => {
    const distance = Math.abs(index - targetIndex);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });

  if (bestIndex < 0 || bestIndex >= totalLength) {
    return findBalancedIndex(indexes, totalLength);
  }

  return bestIndex;
};

function App() {
  const [items, setItems] = useState<Item[]>(DEFAULT_ITEMS);
  const [newItemLabel, setNewItemLabel] = useState("");
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idCounter = useRef(DEFAULT_ITEMS.length);
  const spinTimeoutRef = useRef<number | undefined>(undefined);

  const wheelData = useMemo(() => buildWheelData(items), [items]);
  const { items: wheelItems, indexById, defaultIndex } = wheelData;

  const [currentIndex, setCurrentIndex] = useState(
    () => wheelItems.length ? defaultIndex : 0,
  );

  const currentIndexRef = useRef(currentIndex);
  const wheelItemsLength = wheelItems.length;
  const enabledItems = useMemo(
    () => items.filter((item) => item.enabled),
    [items],
  );

  const recenterOnItem = useCallback(
    (targetId: string) => {
      if (!wheelItemsLength) return;
      const indexes = indexById.get(targetId);
      if (!indexes?.length) return;

      const balancedIndex = findBalancedIndex(indexes, wheelItemsLength);
      setCurrentIndex((previous) =>
        previous === balancedIndex ? previous : balancedIndex,
      );
    },
    [indexById, wheelItemsLength],
  );

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    if (!wheelItemsLength) {
      if (currentIndex !== 0) {
        setCurrentIndex(0);
      }
      return;
    }

    setCurrentIndex((previous) => {
      const clamped = Math.min(
        Math.max(previous, 0),
        wheelItemsLength - 1,
      );

      const entry = wheelItems[clamped];
      if (!entry) return clamped;

      const indexes = indexById.get(entry.id) ?? [];
      if (indexes.includes(clamped)) {
        return clamped;
      }

      if (indexes.length) {
        return findClosestIndex(indexes, clamped, wheelItemsLength);
      }

      const fallbackId = wheelItems[0]?.id;
      if (fallbackId) {
        const fallbackIndexes = indexById.get(fallbackId) ?? [];
        if (fallbackIndexes.length) {
          return findBalancedIndex(fallbackIndexes, wheelItemsLength);
        }
      }

      return clamped;
    });
  }, [wheelItems, wheelItemsLength, indexById, currentIndex]);

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current !== undefined) {
        window.clearTimeout(spinTimeoutRef.current);
        spinTimeoutRef.current = undefined;
      }
    };
  }, []);

  useEffect(() => {
    if (isSpinning || !wheelItemsLength) {
      return;
    }

    setCurrentIndex((previous) => {
      const clamped = Math.min(
        Math.max(previous, 0),
        wheelItemsLength - 1,
      );

      const fallbackId =
        (winnerId && indexById.has(winnerId) && winnerId) ??
        wheelItems[clamped]?.id ??
        wheelItems[0]?.id ??
        null;

      if (!fallbackId) {
        return clamped;
      }

      const indexes = indexById.get(fallbackId);
      if (!indexes?.length) {
        return clamped;
      }

      if (indexes.includes(clamped)) {
        return clamped;
      }

      return findBalancedIndex(indexes, wheelItemsLength);
    });
  }, [wheelItems, wheelItemsLength, indexById, isSpinning, winnerId]);

  const handleAddItem = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newItemLabel.trim();
    if (!trimmed) return;

    idCounter.current += 1;
    const newItem: Item = {
      id: `item-${idCounter.current}`,
      label: trimmed,
      enabled: true,
    };

    setItems((previous) => [...previous, newItem]);
    setNewItemLabel("");
  };

  const handleRemoveItem = (id: string) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
    if (winnerId === id) {
      setWinnerId(null);
    }
  };

  const handleToggleItem = (id: string, checked: boolean | "indeterminate") => {
    const isChecked = checked === true;
    setItems((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, enabled: isChecked } : item,
      ),
    );
  };

  const handleSpin = () => {
    if (isSpinning) return;
    if (!enabledItems.length) {
      setError("Add at least one enabled item before spinning the wheel.");
      return;
    }
    if (!wheelItemsLength) {
      setError("Add at least one item before spinning the wheel.");
      return;
    }

    setError(null);
    const winner =
      enabledItems[Math.floor(Math.random() * enabledItems.length)];
    setWinnerId(winner.id);

    const startIndex = Math.min(
      Math.max(currentIndexRef.current, 0),
      wheelItemsLength - 1,
    );
    const enabledCount = enabledItems.length;
    const minSteps =
      enabledCount * MIN_FULL_ROUNDS +
      Math.floor(Math.random() * enabledCount);
    const targetIndex = findForwardIndex(
      indexById.get(winner.id),
      startIndex,
      minSteps,
    );

    if (targetIndex === -1) {
      recenterOnItem(winner.id);
      return;
    }

    setIsSpinning(true);
    requestAnimationFrame(() => {
      setCurrentIndex(targetIndex);
    });

    if (spinTimeoutRef.current !== undefined) {
      window.clearTimeout(spinTimeoutRef.current);
      spinTimeoutRef.current = undefined;
    }

    spinTimeoutRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      recenterOnItem(winner.id);
      confetti({
        scalar: 0.9,
        spread: 70,
        origin: { y: 0.4 },
      });
      spinTimeoutRef.current = undefined;
    }, SPIN_DURATION_MS + 120);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-12 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1 text-sm font-medium text-primary">
            <Sparkles className="size-4" />
            Randomiser
          </div>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Spin the wheel to pick your next activity
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            Add the ideas you want, toggle the ones you would like to include,
            then let the wheel choose for you with a flourish.
          </p>
        </header>

        <main className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] lg:items-start">
          <section className="flex flex-col gap-8">
            <form
              onSubmit={handleAddItem}
              className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/80 p-5 shadow-lg backdrop-blur-sm sm:flex-row sm:items-center"
            >
              <Input
                value={newItemLabel}
                onChange={(event) => setNewItemLabel(event.target.value)}
                placeholder="Add a new item"
                aria-label="New item"
                className="flex-1"
              />
              <Button type="submit" className="shrink-0">
                <Plus className="mr-2 size-4" />
                Add
              </Button>
            </form>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">
                  Items
                </h2>
                <span className="text-sm text-muted-foreground">
                  {enabledItems.length} enabled · {items.length} total
                </span>
              </div>

              <div className="space-y-3">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/70 bg-card/60 px-4 py-12 text-center text-sm text-muted-foreground">
                    Your list is empty. Add items to get started.
                  </div>
                ) : (
                  items.map((item) => {
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border border-border/60 bg-card/80 px-4 py-3 shadow-sm transition-colors",
                        )}
                      >
                        <Checkbox
                          checked={item.enabled}
                          onCheckedChange={(checked) =>
                            handleToggleItem(item.id, checked)
                          }
                          aria-label={`Toggle ${item.label}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.label}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.enabled ? "Included in spin" : "Skipped"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${item.label}`}
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          <section className="flex flex-col items-center gap-6 rounded-3xl border border-border/60 bg-card/80 py-6 shadow-xl backdrop-blur-sm">
            {wheelItemsLength ? (
              <SpinningWheel
                items={wheelItems}
                activeIndex={currentIndex}
                itemHeight={WHEEL_ITEM_HEIGHT}
                visibleCount={WHEEL_VISIBLE_COUNT}
                spinning={isSpinning}
                durationMs={SPIN_DURATION_MS}
              />
            ) : (
              <div className="flex h-80 w-full items-center justify-center rounded-2xl border border-dashed border-border/70 bg-card/60 text-sm text-muted-foreground">
                Add items to activate the wheel.
              </div>
            )}

            <div className="flex flex-col items-center gap-3">
              <Button
                size="lg"
                className="min-w-[160px]"
                onClick={handleSpin}
                disabled={isSpinning || !enabledItems.length}
              >
                <Sparkles className="mr-2 size-5" />
                {isSpinning ? "Spinning..." : "Choose"}
              </Button>
              {error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Spin duration ≈ {(SPIN_DURATION_MS / 1000).toFixed(1)}s
                </p>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;
