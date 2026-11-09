import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { initializeStudyStorage, REMEMBER_KEY, setStorageUser } from "@/lib/storage";

const TAB_KEY = "examforge.session-active";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // "Remember me" off: end the session when the browser was closed and reopened.
    const remembered = window.localStorage.getItem(REMEMBER_KEY) !== "0";
    if (!remembered && !window.sessionStorage.getItem(TAB_KEY)) {
      await supabase.auth.signOut();
      setStorageUser(null);
      throw redirect({ to: "/auth" });
    }
    window.sessionStorage.setItem(TAB_KEY, "1");

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    await initializeStudyStorage(data.user.id);
    return { user: data.user };
  },
  component: () => <Outlet />,
});
