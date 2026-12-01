import { createFileRoute } from "@tanstack/react-router";
import { BillingSection } from "@/components/admin/BillingSection";

export const Route = createFileRoute("/admin/billing")({
  component: BillingPage,
});

function BillingPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="admin-h1">Billing</h1>
        <p className="admin-muted mt-1">Create bills, track revenue, export CSV.</p>
      </div>
      <BillingSection />
    </div>
  );
}
