import { useRef, useState } from "react";
import { Loader2, Volume2, Square } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { readAloud } from "@/lib/exam.functions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SpeakButton({
  text,
  label = "Read aloud",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const speak = useServerFn(readAloud);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(false);
  };

  const play = async () => {
    if (playing) return stop();
    setLoading(true);
    try {
      const { audio } = await speak({ data: { text, voice: "alloy" } });
      const el = new Audio(audio);
      audioRef.current = el;
      el.onended = () => setPlaying(false);
      await el.play();
      setPlaying(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Read-aloud failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={play}
      disabled={loading}
      className={cn("gap-2 border-primary/40 text-primary hover:bg-primary/10", className)}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : playing ? (
        <Square className="size-4" />
      ) : (
        <Volume2 className="size-4" />
      )}
      {playing ? "Stop" : label}
    </Button>
  );
}
