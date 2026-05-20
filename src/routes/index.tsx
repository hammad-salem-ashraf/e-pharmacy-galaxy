import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth, primaryRole, dashboardPathFor } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Pill, ShieldCheck, Building2, User } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      navigate({ to: dashboardPathFor(primaryRole(roles)) });
    }
  }, [user, roles, loading, navigate]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <Pill className="h-5 w-5 text-primary" />
            <span>MediHub</span>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="ghost"><Link to="/auth">Sign in</Link></Button>
            <Button asChild><Link to="/auth" search={{ mode: "signup" } as any}>Get started</Link></Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-20">
        <section className="text-center max-w-3xl mx-auto">
          <h1 className="text-5xl font-bold tracking-tight">
            Smart E-Pharmacy Platform
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            A multi-tenant network connecting pharmacies, administrators, and patients —
            all under one secure, role-based platform.
          </p>
          <div className="mt-8 flex gap-3 justify-center">
            <Button size="lg" asChild><Link to="/auth">Get Started</Link></Button>
          </div>
        </section>

        <section className="mt-24 grid md:grid-cols-3 gap-6">
          {[
            { icon: ShieldCheck, title: "Super Admin", desc: "Oversee every pharmacy, approve licenses, and monitor global analytics." },
            { icon: Building2, title: "Pharmacy Admin", desc: "Manage your inventory, prices, orders, and customer requests — only yours." },
            { icon: User, title: "Patient", desc: "Browse medicines across pharmacies, order, and track delivery in real time." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-lg border p-6">
              <Icon className="h-6 w-6 text-primary mb-3" />
              <h3 className="font-semibold text-lg">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
