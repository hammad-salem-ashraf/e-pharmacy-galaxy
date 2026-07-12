import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";
import { DashboardShell } from "@/components/DashboardShell";
import { LayoutDashboard, Building2, Users, Pill, BarChart3 } from "lucide-react";

export const Route = createFileRoute("/super-admin")({
  component: () => (
    <RequireRole role="super_admin">
      <DashboardShell
        title="Super Admin Console"
        roleLabel="Super Admin"
        nav={[
          { label: "Overview", icon: LayoutDashboard, to: "/super-admin" },
          { label: "Pharmacies", icon: Building2, to: "/super-admin/pharmacies" },
          { label: "Users & roles", icon: Users, to: "/super-admin/users" },
          { label: "All medicines", icon: Pill, to: "/super-admin/medicines" },
          { label: "Analytics", icon: BarChart3, to: "/super-admin/analytics" },
        ]}
      >
        <Outlet />
      </DashboardShell>
    </RequireRole>
  ),
});
