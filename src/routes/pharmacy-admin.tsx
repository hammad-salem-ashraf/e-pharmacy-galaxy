import { createFileRoute } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";
import { DashboardShell, PlaceholderCard } from "@/components/DashboardShell";
import { LayoutDashboard, Package, ShoppingCart, FileText, BarChart3, Building2 } from "lucide-react";

export const Route = createFileRoute("/pharmacy-admin")({
  component: () => (
    <RequireRole role="pharmacy_admin">
      <PharmacyAdmin />
    </RequireRole>
  ),
});

function PharmacyAdmin() {
  return (
    <DashboardShell
      title="Pharmacy Console"
      roleLabel="Pharmacy Admin"
      nav={[
        { label: "Overview", icon: LayoutDashboard },
        { label: "Pharmacy profile", icon: Building2 },
        { label: "Inventory", icon: Package },
        { label: "Orders", icon: ShoppingCart },
        { label: "Prescriptions", icon: FileText },
        { label: "Reports", icon: BarChart3 },
      ]}
    >
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <PlaceholderCard title="Medicine inventory" desc="Add, edit, and track stock and expiry dates for your pharmacy only." />
        <PlaceholderCard title="Order queue" desc="Approve patient orders and update lifecycle status." />
        <PlaceholderCard title="Prescriptions" desc="Review uploaded prescriptions before approving orders." />
        <PlaceholderCard title="Pricing" desc="Manage prices for your medicines." />
        <PlaceholderCard title="Sales reports" desc="Pharmacy-specific revenue and order analytics." />
        <PlaceholderCard title="Pharmacy profile" desc="Manage name, location, license, contacts." />
      </div>
    </DashboardShell>
  );
}
