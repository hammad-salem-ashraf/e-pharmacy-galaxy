import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";
import { DashboardShell } from "@/components/DashboardShell";
import { LayoutDashboard, Pill, ClipboardList, FileText, Building2, BarChart3 } from "lucide-react";

export const Route = createFileRoute("/pharmacy-admin")({
  component: () => (
    <RequireRole role="pharmacy_admin">
      <DashboardShell
        title="Pharmacy Console"
        roleLabel="Pharmacy Admin"
        nav={[
          { label: "Overview", icon: LayoutDashboard, to: "/pharmacy-admin" },
          { label: "Pharmacy profile", icon: Building2, to: "/pharmacy-admin/profile" },
          { label: "Medicines", icon: Pill, to: "/pharmacy-admin/medicines" },
          { label: "Orders", icon: ClipboardList, to: "/pharmacy-admin/orders" },
          { label: "Prescriptions", icon: FileText, to: "/pharmacy-admin/prescriptions" },
          { label: "Analytics", icon: BarChart3, to: "/pharmacy-admin/analytics" },
        ]}
      >
        <Outlet />
      </DashboardShell>
    </RequireRole>
  ),
});
