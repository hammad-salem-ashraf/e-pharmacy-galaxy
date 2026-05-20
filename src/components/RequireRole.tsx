import { ReactNode, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppRole, dashboardPathFor, primaryRole, useAuth } from "@/lib/auth";

export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    if (!roles.includes(role)) {
      navigate({ to: dashboardPathFor(primaryRole(roles)) });
    }
  }, [user, roles, loading, role, navigate]);

  if (loading || !user || !roles.includes(role)) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  return <>{children}</>;
}
