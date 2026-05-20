import { createFileRoute } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";
import { DashboardShell, PlaceholderCard } from "@/components/DashboardShell";
import { Search, ShoppingCart, ClipboardList, Upload, User, MapPin } from "lucide-react";

export const Route = createFileRoute("/patient")({
  component: () => (
    <RequireRole role="patient">
      <Patient />
    </RequireRole>
  ),
});

function Patient() {
  return (
    <DashboardShell
      title="My Pharmacy"
      roleLabel="Patient"
      nav={[
        { label: "Browse medicines", icon: Search },
        { label: "Cart", icon: ShoppingCart },
        { label: "Orders", icon: ClipboardList },
        { label: "Prescriptions", icon: Upload },
        { label: "Addresses", icon: MapPin },
        { label: "Profile", icon: User },
      ]}
    >
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <PlaceholderCard title="Browse medicines" desc="Search medicines across approved pharmacies." />
        <PlaceholderCard title="Cart & checkout" desc="Add items and place orders." />
        <PlaceholderCard title="Order tracking" desc="Live status: Placed → Approved → Dispatched → Delivered." />
        <PlaceholderCard title="Prescriptions" desc="Upload prescriptions for prescription-required medicines." />
        <PlaceholderCard title="Order history" desc="View invoices and reorder past purchases." />
        <PlaceholderCard title="Profile & addresses" desc="Manage delivery addresses and account info." />
      </div>
    </DashboardShell>
  );
}
