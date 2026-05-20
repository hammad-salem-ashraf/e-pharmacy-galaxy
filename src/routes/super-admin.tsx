import { createFileRoute } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";
import { DashboardShell, PlaceholderCard } from "@/components/DashboardShell";
import { LayoutDashboard, Building2, Users, BarChart3, Settings, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/super-admin")({
  component: () => (
    <RequireRole role="super_admin">
      <SuperAdmin />
    </RequireRole>
  ),
});

function SuperAdmin() {
  return (
    <DashboardShell
      title="Super Admin Console"
      roleLabel="Super Admin"
      nav={[
        { label: "Overview", icon: LayoutDashboard },
        { label: "Pharmacies", icon: Building2 },
        { label: "Users & Roles", icon: Users },
        { label: "Analytics", icon: BarChart3 },
        { label: "Disputes", icon: ShieldAlert },
        { label: "System Settings", icon: Settings },
      ]}
    >
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <PlaceholderCard title="Pharmacy approvals" desc="Approve, suspend, or delete pharmacies on the platform." />
        <PlaceholderCard title="Global analytics" desc="Sales, orders, users, inventory across the network." />
        <PlaceholderCard title="User & role management" desc="Assign pharmacy admins and manage all accounts." />
        <PlaceholderCard title="Commissions & tax" desc="Configure platform-wide commission and tax rules." />
        <PlaceholderCard title="Dispute center" desc="Mediate disputes between pharmacies and patients." />
        <PlaceholderCard title="Activity logs" desc="Audit trail of administrative actions." />
      </div>
    </DashboardShell>
  );
}
