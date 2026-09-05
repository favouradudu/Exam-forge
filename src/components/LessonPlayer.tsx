import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { readAloud } from "@/lib/exam.functions";

export interface LessonScene {
  caption: string;
  say: string;
}

/**
 * Plays the explanation back as an animated, narrated mini-lesson —
 * scene captions on screen while a teacher voice reads each scene.
 */
export function LessonPlayer({ title, scenes }: { title: string; scenes: LessonScene[] }) {
  const speak = useServerFn(readAloud);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cache = useRef(new Map<number, string>());
  const playingRef = useRef(false);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      playingRef.current = false;
    };
  }, []);

  const stop = () => {
    playingRef.current = false;
    setPlaying(false);
    audioRef.current?.pause();
    audioRef.current = null;
  };

  const narrate = async (from: number) => {
    playingRef.current = true;
    setPlaying(true);
    for (let i = from; i < scenes.length; i += 1) {
      if (!playingRef.current) return;
      setIndex(i);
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
      await new Promise<void>((resolve) => {
        el.onended = () => resolve();
        el.onerror = () => resolve();
        void el.play().catch(() => resolve());
      });
    }
    stop();
    setIndex(scenes.length - 1);
  };

  if (!scenes.length) return null;
  const scene = scenes[Math.min(index, scenes.length - 1)];

  return (
    <div className="neon-panel overflow-hidden">
      <div className="relative grid min-h-[280px] place-items-center bg-[radial-gradient(circle_at_30%_20%,hsl(var(--primary)/0.18),transparent_60%),radial-gradient(circle_at_75%_80%,hsl(var(--accent)/0.18),transparent_55%)] px-6 py-12 text-center">
        <div key={index} className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
            Scene {index + 1} / {scenes.length}
          </p>
          <h3 className="mt-3 font-display text-3xl font-bold leading-tight neon-text sm:text-4xl">
            {scene.caption}
          </h3>
          <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
            {scene.say}
          </p>
        </div>
        {loading && (
          <span className="absolute right-4 top-4 flex items-center gap-2 text-xs text-primary">
            <Loader2 className="size-3 animate-spin" /> preparing voice
          </span>
        )}
      </div>

      <div className="space-y-3 border-t border-border/60 p-4">
        <Progress value={((index + 1) / scenes.length) * 100} className="h-1.5" />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            className="gap-2"
            onClick={() => (playing ? stop() : void narrate(index))}
            disabled={loading}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            {playing ? "Pause lesson" : index === 0 ? "Play lesson" : "Resume"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={() => {
              stop();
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
              setIndex(0);
            }}
          >
            <RotateCcw className="size-4" /> Restart
          </Button>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">{title}</span>
        </div>
      </div>
    </div>
  );
}
