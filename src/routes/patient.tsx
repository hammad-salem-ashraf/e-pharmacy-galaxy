import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";
import { DashboardShell } from "@/components/DashboardShell";
import { Search, ShoppingCart, ClipboardList, Upload, LayoutDashboard } from "lucide-react";

export const Route = createFileRoute("/patient")({
  component: () => (
    <RequireRole role="patient">
      <DashboardShell
        title="My Pharmacy"
        roleLabel="Patient"
        nav={[
          { label: "Overview", icon: LayoutDashboard, to: "/patient" },
          { label: "Browse medicines", icon: Search, to: "/patient/browse" },
          { label: "Cart", icon: ShoppingCart, to: "/patient/cart" },
          { label: "My orders", icon: ClipboardList, to: "/patient/orders" },
          { label: "Prescriptions", icon: Upload, to: "/patient/prescriptions" },
        ]}
      >
        <Outlet />
      </DashboardShell>
    </RequireRole>
  ),
});
