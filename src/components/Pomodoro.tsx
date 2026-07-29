import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

const FOCUS = 25 * 60;
const REST = 5 * 60;

export function Pomodoro({ onSessionComplete }: { onSessionComplete?: () => void }) {
  const [phase, setPhase] = useState<"focus" | "rest">("focus");
  const [left, setLeft] = useState(FOCUS);
  const [running, setRunning] = useState(false);
  const completeRef = useRef(onSessionComplete);
  completeRef.current = onSessionComplete;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhase((p) => {
          const next = p === "focus" ? "rest" : "focus";
          if (p === "focus") completeRef.current?.();
          setLeft(next === "focus" ? FOCUS : REST);
          return next;
        });
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const total = phase === "focus" ? FOCUS : REST;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="neon-panel p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Timer className="size-4 text-accent" /> Focus Timer
        </h3>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs uppercase tracking-wider text-accent">
          {phase === "focus" ? "Deep work" : "Recovery"}
        </span>
      </div>
      <p className="mt-3 font-mono text-5xl font-bold tabular-nums neon-text">
        {mm}:{ss}
      </p>
      <Progress value={((total - left) / total) * 100} className="mt-4 h-1.5" />
      <div className="mt-4 flex gap-2">
        <Button size="sm" onClick={() => setRunning((r) => !r)} className="gap-2">
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          {running ? "Pause" : "Start"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-2"
          onClick={() => {
            setRunning(false);
            setPhase("focus");
            setLeft(FOCUS);
          }}
        >
          <RotateCcw className="size-4" /> Reset
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">25 min testing · 5 min rest</p>
    </div>
  );
}
