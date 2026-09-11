import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Maximize2, Minimize2, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { drawScene, readAloud } from "@/lib/exam.functions";

export interface LessonScene {
  caption: string;
  say: string;
}

/** Splits narration into short subtitle lines that appear in sync with the voice. */
function toLines(text: string) {
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const lines: string[] = [];
  for (const part of parts) {
    if (part.length <= 90) lines.push(part.trim());
    else {
      const words = part.split(" ");
      for (let i = 0; i < words.length; i += 14) lines.push(words.slice(i, i + 14).join(" "));
    }
  }
  return lines.length ? lines : [text];
}

/**
 * Plays the explanation back as a lesson video — an animated whiteboard class
 * with a teacher on screen, live subtitles and a narrating voice.
 */
export function LessonPlayer({
  title,
  scenes,
  topic,
}: {
  title: string;
  scenes: LessonScene[];
  topic?: string;
}) {
  const speak = useServerFn(readAloud);
  const draw = useServerFn(drawScene);
  const [art, setArt] = useState<Record<number, string>>({});
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [talking, setTalking] = useState(false);
  const [line, setLine] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [theater, setTheater] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cache = useRef(new Map<number, string>());
  const artCache = useRef(new Map<number, string>());
  const playingRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const stop = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    setTalking(false);
    audioRef.current?.pause();
    audioRef.current = null;
  }, []);

  useEffect(() => () => stop(), [stop]);

  const scene = scenes[Math.min(index, Math.max(scenes.length - 1, 0))];
  const lines = scene ? toLines(scene.say) : [];

  const ensureArt = useCallback(
    async (i: number) => {
      if (i < 0 || i >= scenes.length || artCache.current.has(i)) return;
      artCache.current.set(i, "");
      try {
        const { image } = await draw({ data: { caption: scenes[i].caption, say: scenes[i].say, topic } });
        artCache.current.set(i, image);
        setArt((a) => ({ ...a, [i]: image }));
      } catch {
        artCache.current.delete(i);
      }
    },
    [draw, scenes, topic],
  );

  useEffect(() => {
    void ensureArt(0);
  }, [ensureArt]);

  const narrate = async (from: number) => {
    playingRef.current = true;
    setPlaying(true);
    for (let i = from; i < scenes.length; i += 1) {
      if (!playingRef.current) return;
      setIndex(i);
      setLine(0);
      setElapsed(0);
      void ensureArt(i);
      void ensureArt(i + 1);
      let src = cache.current.get(i);
      if (!src) {
        setLoading(true);
        try {
          const { audio } = await speak({ data: { text: scenes[i].say, voice: "alloy" } });
          src = audio;
          cache.current.set(i, audio);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Voice unavailable");
          stop();
          return;
        } finally {
          setLoading(false);
        }
      }
      if (!playingRef.current) return;

      const el = new Audio(src);
      audioRef.current = el;
      const sceneLines = toLines(scenes[i].say);
      setTalking(true);
      await new Promise<void>((resolve) => {
        el.ontimeupdate = () => {
          const total = el.duration || 1;
          setElapsed(el.currentTime / total);
          setLine(Math.min(sceneLines.length - 1, Math.floor((el.currentTime / total) * sceneLines.length)));
        };
        el.onended = () => resolve();
        el.onerror = () => resolve();
        void el.play().catch(() => resolve());
      });
      setTalking(false);
    }
    stop();
    setIndex(scenes.length - 1);
  };

  const toggleTheater = async () => {
    const node = stageRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setTheater(false);
      } else {
        await node.requestFullscreen();
        setTheater(true);
      }
    } catch {
      setTheater((t) => !t);
    }
  };

  if (!scenes.length || !scene) return null;

  const overall = ((index + Math.min(elapsed, 1)) / scenes.length) * 100;

  return (
    <div className="neon-panel overflow-hidden">
      <div
        ref={stageRef}
        className="relative aspect-video w-full overflow-hidden bg-[radial-gradient(circle_at_20%_10%,hsl(var(--primary)/0.22),transparent_55%),radial-gradient(circle_at_85%_85%,hsl(var(--accent)/0.2),transparent_55%),linear-gradient(160deg,hsl(var(--background)),hsl(var(--secondary)))]"
      >
        {/* classroom grid */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.14] [background-image:linear-gradient(hsl(var(--primary)/0.5)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--primary)/0.5)_1px,transparent_1px)] [background-size:44px_44px]"
        />

        {/* scene illustration */}
        {art[index] && (
          <img
            key={`art-${index}`}
            src={art[index]}
            alt={scene.caption}
            className="pointer-events-none absolute inset-0 size-full animate-in fade-in object-cover opacity-45 duration-1000 [animation:none] motion-safe:animate-[kenburns_18s_ease-out_forwards]"
          />
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/40" />

        {/* whiteboard */}
        <div className="absolute inset-x-[6%] top-[8%] bottom-[26%] rounded-2xl border border-primary/30 bg-background/40 p-6 backdrop-blur-sm sm:p-10">
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-accent sm:text-xs">
            Lesson {index + 1} of {scenes.length}
          </p>
          <h3
            key={`cap-${index}`}
            className="mt-3 animate-in fade-in slide-in-from-bottom-3 font-display text-2xl font-bold leading-tight neon-text duration-500 sm:text-4xl"
          >
            {scene.caption}
          </h3>
          <span
            className="mt-4 block h-[3px] rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-700"
            style={{ width: `${Math.max(12, Math.min(elapsed, 1) * 100)}%` }}
          />
          <ul className="mt-5 space-y-2">
            {lines.slice(0, line + 1).map((l, i) => (
              <li
                key={`${index}-${i}`}
                className="animate-in fade-in slide-in-from-left-3 text-sm leading-relaxed text-foreground/85 duration-500 sm:text-base"
              >
                <span className="mr-2 text-accent">▸</span>
                {l}
              </li>
            ))}
          </ul>
        </div>

        {/* teacher */}
        <div className="absolute bottom-[6%] left-[6%] flex items-end gap-3">
          <div
            className={`grid size-16 place-items-center rounded-full border-2 border-primary/60 bg-secondary text-3xl shadow-[0_0_30px_hsl(var(--primary)/0.45)] transition-transform sm:size-20 sm:text-4xl ${
              talking ? "animate-bounce" : ""
            }`}
          >
            🧑🏽‍🏫
          </div>
          <div className="mb-2 flex items-end gap-1" aria-hidden>
            {[0, 1, 2, 3, 4].map((b) => (
              <span
                key={b}
                className={`w-1.5 rounded-full bg-accent transition-all duration-200 ${
                  talking ? "animate-pulse" : "opacity-40"
                }`}
                style={{ height: talking ? `${8 + ((b * 7 + index * 5) % 22)}px` : "6px" }}
              />
            ))}
          </div>
        </div>

        {/* live subtitle */}
        <div className="absolute inset-x-[6%] bottom-[6%] ml-24 rounded-xl bg-background/75 px-4 py-3 text-center backdrop-blur sm:ml-28">
          <p key={`sub-${index}-${line}`} className="animate-in fade-in text-xs duration-300 sm:text-sm">
            {lines[Math.min(line, lines.length - 1)]}
          </p>
        </div>

        {loading && (
          <span className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-background/70 px-3 py-1 text-xs text-primary">
            <Loader2 className="size-3 animate-spin" /> loading class
          </span>
        )}

        <button
          type="button"
          onClick={toggleTheater}
          aria-label={theater ? "Exit full screen" : "Watch full screen"}
          className="absolute right-4 bottom-4 rounded-full bg-background/70 p-2 text-foreground/80 transition-colors hover:text-primary"
        >
          {theater ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>

        {!playing && !loading && (
          <button
            type="button"
            onClick={() => void narrate(index)}
            aria-label="Play the lesson video"
            className="absolute inset-0 grid place-items-center bg-background/45 backdrop-blur-[2px] transition-opacity hover:bg-background/30"
          >
            <span className="grid size-20 place-items-center rounded-full border-2 border-primary bg-primary/20 shadow-[0_0_40px_hsl(var(--primary)/0.6)]">
              <Play className="size-8 text-primary" />
            </span>
          </button>
        )}
      </div>

      <div className="space-y-3 border-t border-border/60 p-4">
        <Progress value={overall} className="h-1.5" />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            className="gap-2"
            onClick={() => (playing ? stop() : void narrate(index))}
            disabled={loading}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            {playing ? "Pause class" : index === 0 ? "Play class" : "Resume"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={() => {
              stop();
              setLine(0);
              setElapsed(0);
              setIndex((i) => Math.min(i + 1, scenes.length - 1));
            }}
          >
            <SkipForward className="size-4" /> Next scene
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="gap-2"
            onClick={() => {
              stop();
              setLine(0);
              setElapsed(0);
              setIndex(0);
            }}
          >
            <RotateCcw className="size-4" /> Restart
          </Button>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">{title}</span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {scenes.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                stop();
                setLine(0);
                setElapsed(0);
                setIndex(i);
              }}
              className={`shrink-0 rounded-lg border px-3 py-2 text-left text-[11px] transition-colors ${
                i === index
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="font-mono">{String(i + 1).padStart(2, "0")}</span>
              <span className="ml-2 line-clamp-1 max-w-[140px] align-middle">{s.caption}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
