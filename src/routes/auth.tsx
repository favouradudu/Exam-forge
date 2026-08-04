import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Loader2, LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { REMEMBER_KEY, setStorageUser } from "@/lib/storage";
import { z } from "zod";

const KNOWN_KEY = "examforge.knownEmails";

const Credentials = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .email("That email address doesn't look valid."),
  password: z.string().min(6, "Passwords must be at least 6 characters."),
});

function knownEmails(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(KNOWN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function rememberEmail(email: string) {
  const list = knownEmails();
  const normalized = email.trim().toLowerCase();
  if (!list.includes(normalized)) {
    window.localStorage.setItem(KNOWN_KEY, JSON.stringify([...list, normalized]));
  }
}

/** Turns raw auth errors into precise, actionable messages. */
function explain(message: string, email: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return knownEmails().includes(email.trim().toLowerCase())
      ? "Incorrect password for this email. Check your password and try again."
      : "We don't recognise that email. Create an account first, or check for typos.";
  }
  if (m.includes("email not confirmed")) return "Confirm your email from your inbox, then sign in.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "An account already exists for this email — switch to Sign in.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Too many attempts. Please wait a moment and try again.";
  return message;
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — ExamForge" },
      {
        name: "description",
        content:
          "Sign in or create your ExamForge account to keep your courses, chapters and practice papers tied to you.",
      },
      { property: "og:title", content: "Sign in — ExamForge" },
      {
        property: "og:description",
        content: "Secure ExamForge accounts with stay-signed-in support.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setStorageUser(data.session.user.id);
        navigate({ to: "/dashboard", replace: true });
      }
    });
  }, [navigate]);

  const persist = (userId: string) => {
    window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
    setStorageUser(userId);
    navigate({ to: "/dashboard", replace: true });
  };

  const validate = () => {
    const parsed = Credentials.safeParse({ email, password });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue.message);
      toast.error(issue.message);
      return null;
    }
    setError(null);
    return parsed.data;
  };

  const signIn = async () => {
    const creds = validate();
    if (!creds) return;
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword(creds);
    setBusy(false);
    if (authError) {
      const message = explain(authError.message, creds.email);
      setError(message);
      return toast.error(message);
    }
    if (data.user) {
      rememberEmail(creds.email);
      persist(data.user.id);
    }
  };

  const signUp = async () => {
    const creds = validate();
    if (!creds) return;
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signUp({
      ...creds,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (authError) {
      const message = explain(authError.message, creds.email);
      setError(message);
      return toast.error(message);
    }
    // Supabase returns a success-shaped response for an existing email, but with
    // an empty identities array — treat that as "already registered".
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      const message = "An account already exists for this email — switch to Sign in.";
      setError(message);
      return toast.error(message);
    }
    rememberEmail(creds.email);
    if (data.session?.user) persist(data.session.user.id);
    else toast.success("Check your inbox to confirm your email, then sign in.");
  };

  const google = async () => {
    window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) return toast.error("Google sign-in failed. Please try again.");
    if (result.redirected) return;
    const { data } = await supabase.auth.getUser();
    if (data.user) persist(data.user.id);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="neon-panel animate-rise w-full max-w-md p-7">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary glow-primary">
            <BookOpen className="size-4" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight neon-text">ExamForge</span>
        </div>
        <h1 className="mt-5 text-2xl font-bold">Your exam vault</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Courses, chapters and papers stay tied to your account.
        </p>

        <Tabs defaultValue="signin" className="mt-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Create account</TabsTrigger>
          </TabsList>

          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Checkbox
                checked={remember}
                onCheckedChange={(v) => setRemember(v === true)}
                id="remember"
              />
              Remember me — stay signed in on this device
            </label>
          </div>

          <TabsContent value="signin" className="mt-5">
            <Button className="w-full gap-2" disabled={busy} onClick={signIn}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
              Sign in
            </Button>
          </TabsContent>
          <TabsContent value="signup" className="mt-5">
            <Button className="w-full gap-2" disabled={busy} onClick={signUp}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
              Create account
            </Button>
          </TabsContent>
        </Tabs>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>

        <Button variant="outline" className="w-full" onClick={google}>
          Continue with Google
        </Button>
      </div>
    </div>
  );
}
