import { createFileRoute, Link } from "@tanstack/react-router";
import { Route as AdminRoute } from "../admin";
import { useAdminBookings, useBills, useGallery, useUsers } from "@/lib/queries";

export const Route = createFileRoute("/admin/")({
  component: AdminOverview,
});

const pad = (value: number) => String(value).padStart(2, "0");
const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const rupees = (value: number) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const QUICK_LINKS = [
  { to: "/admin/bookings" as const, label: "Bookings", hint: "Live queue & past visits" },
  { to: "/admin/billing" as const, label: "Billing", hint: "Create bills, revenue, CSV" },
  { to: "/admin/services" as const, label: "Services", hint: "Edit pricing & combo offer" },
  { to: "/admin/gallery" as const, label: "Gallery", hint: "Add or remove photos" },
];

function AdminOverview() {
  const session = AdminRoute.useLoaderData();
  const { data: bookings = [] } = useAdminBookings(true, 15_000);
  const { data: bills = [] } = useBills(true);
  const { data: gallery = [] } = useGallery();
  const isAdmin = session.user?.role === "admin";
  const { data: users = [] } = useUsers(isAdmin);

  const activeQueue = bookings.filter((booking) => booking.status === "active").length;
  const month = thisMonth();
  const monthBills = bills.filter((bill) => bill.date.startsWith(month));
  const monthRevenue = monthBills.reduce((sum, bill) => sum + bill.total, 0);

  const stats = [
    { label: "Active queue", value: String(activeQueue) },
    { label: `Bills · ${month}`, value: String(monthBills.length) },
    { label: `Revenue · ${month}`, value: rupees(monthRevenue) },
    { label: "Gallery photos", value: String(gallery.length) },
    ...(isAdmin ? [{ label: "DB users", value: String(users.length) }] : []),
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="admin-h1">Overview</h1>
        <p className="admin-muted mt-1">Today at a glance.</p>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="admin-stat">
            <span className="admin-stat-label">{stat.label}</span>
            <span className="admin-stat-value">{stat.value}</span>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className="admin-card block no-underline transition-colors hover:border-primary/50"
          >
            <span className="admin-h2">{link.label}</span>
            <span className="admin-muted mt-1 block">{link.hint}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
