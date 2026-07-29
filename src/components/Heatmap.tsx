import { Flame } from "lucide-react";
import type { WeakSpot } from "@/lib/storage";

function tone(rate: number) {
  if (rate >= 0.6) return "bg-destructive/25 border-destructive/60 text-destructive";
  if (rate >= 0.35) return "bg-warning/20 border-warning/50 text-warning";
  if (rate > 0) return "bg-primary/15 border-primary/40 text-primary";
  return "bg-success/15 border-success/40 text-success";
}

export function Heatmap({ spots }: { spots: WeakSpot[] }) {
  return (
    <div className="neon-panel p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <Flame className="size-4 text-destructive" /> Weakness Heatmap
      </h3>
      {spots.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Complete a quiz and your weak sub-topics will light up here.
        </p>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {spots.slice(0, 12).map((spot) => (
            <div
              key={spot.topic}
              className={`rounded-lg border px-3 py-2.5 transition-transform hover:scale-[1.02] ${tone(spot.rate)}`}
            >
              <p className="truncate text-sm font-medium">{spot.topic}</p>
              <p className="mt-0.5 font-mono text-xs opacity-80">
                {spot.missed}/{spot.total} missed · {Math.round(spot.rate * 100)}%
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
