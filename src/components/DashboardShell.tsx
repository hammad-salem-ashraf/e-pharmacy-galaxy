import { ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Pill, LogOut } from "lucide-react";
import { NotificationsBell } from "@/components/NotificationsBell";


export type NavItem = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  to: string;
};

export function DashboardShell({
  title,
  roleLabel,
  nav,
  children,
}: {
  title: string;
  roleLabel: string;
  nav: NavItem[];
  children: ReactNode;
}) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className="w-60 border-r bg-card hidden md:flex flex-col">
        <Link to="/" className="flex items-center gap-2 px-6 py-4 border-b font-semibold">
          <Pill className="h-5 w-5 text-primary" /> MediHub
        </Link>
        <div className="px-4 py-3 text-xs uppercase tracking-wide text-muted-foreground">
          {roleLabel}
        </div>
        <nav className="flex-1 px-2 space-y-1">
          {nav.map(({ label, icon: Icon, to }) => {
            const active = pathname === to || (to !== "/" && pathname.startsWith(to + "/"));
            return (
              <Link
                key={to}
                to={to}
                className={`w-full flex items-center gap-2 rounded-md px-3 py-2 text-sm text-left hover:bg-accent ${
                  active ? "bg-accent text-foreground font-medium" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-4 text-xs text-muted-foreground truncate">
          {user?.email}
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="border-b px-6 py-3 flex items-center justify-between">
          <h1 className="text-lg font-semibold">{title}</h1>
          <div className="flex items-center gap-1">
            <NotificationsBell />
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-auto">{children}</main>
      </div>
    </div>
  );
}

export function PlaceholderCard({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1">{desc}</p>
    </div>
  );
}
