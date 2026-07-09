import { createMiddleware } from "@tanstack/react-start";

// Attach the Supabase bearer token to server-fn requests.
// Lazy-import the browser client so it never evaluates during SSR
// (the generated client touches localStorage at module scope).
export const attachSupabaseAuthClient = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    if (typeof window === "undefined") return next();
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        return next({ headers: { Authorization: `Bearer ${token}` } });
      }
    } catch {
      // fall through
    }
    return next();
  },
);
