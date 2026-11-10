import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Cloud, CloudOff, LayoutDashboard, LoaderCircle, LogOut, Upload, Library, Sparkles, Skull } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ResetAllData } from "@/components/ResetAllData";
import { supabase } from "@/integrations/supabase/client";
import { getStudySyncStatus, STUDY_SYNC_EVENT, type StudySyncStatus } from "@/lib/study-sync";
import { retryStudySync, setStorageUser } from "@/lib/storage";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/upload", label: "Ingest", icon: Upload },
  { to: "/explain", label: "Explain", icon: Sparkles },
  { to: "/courses", label: "Archive", icon: Library },
  { to: "/graveyard", label: "Graveyard", icon: Skull },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<StudySyncStatus>("local");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const updateSyncStatus = () => setSyncStatus(getStudySyncStatus());
    updateSyncStatus();
    window.addEventListener(STUDY_SYNC_EVENT, updateSyncStatus);
    return () => window.removeEventListener(STUDY_SYNC_EVENT, updateSyncStatus);
  }, []);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setStorageUser(null);
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/dashboard" className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary glow-primary">
              <BookOpen className="size-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight neon-text">
              ExamForge
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                <item.icon className="size-4 sm:hidden" />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
              role="status"
              aria-live="polite"
              title={
                syncStatus === "error"
                  ? "Cloud sync failed. Your study data remains saved on this phone."
                  : syncStatus === "synced"
                    ? "Study data is saved to your account."
                    : syncStatus === "loading"
                      ? "Loading your account's study data."
                      : syncStatus === "pending"
                        ? "Saving study data to your account."
                        : "Study data is saved on this phone."
              }
            >
              {syncStatus === "error" ? (
                <Button variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-destructive" onClick={retryStudySync}>
                  <CloudOff className="size-4" />
                  <span className="hidden sm:inline">Retry sync</span>
                </Button>
              ) : syncStatus === "pending" || syncStatus === "loading" ? (
                <span className="flex items-center gap-1.5 px-2">
                  <LoaderCircle className="size-4 animate-spin" />
                  <span className="hidden sm:inline">{syncStatus === "loading" ? "Loading" : "Saving"}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 px-2">
                  <Cloud className="size-4" />
                  <span className="hidden sm:inline">{syncStatus === "synced" ? "Cloud saved" : "On this phone"}</span>
                </span>
              )}
            </div>
            <ResetAllData variant="compact" />
            <Button variant="ghost" size="sm" className="gap-2" onClick={signOut}>
              <LogOut className="size-4" />
              <span className="hidden md:inline">{email ?? "Sign out"}</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        ExamForge — forge every chapter into exam-ready mastery.
      </footer>
    </div>
  );
}
