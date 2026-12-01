import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateBookingStatusFn } from "@/fns/admin";
import { queryKeys, useAdminBookings } from "@/lib/queries";

export const Route = createFileRoute("/admin/bookings")({
  component: BookingsPage,
});

function BookingsPage() {
  const queryClient = useQueryClient();
  const { data: bookings = [] } = useAdminBookings(true, 5000);

  const statusMutation = useMutation({
    mutationFn: (input: { code: string; status: "completed" | "expired" }) =>
      updateBookingStatusFn({ data: input }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.adminBookings }),
  });

  const activeBookings = bookings
    .filter((booking) => booking.status === "active")
    .sort((a, b) => a.bookedAt - b.bookedAt);
  const pastBookings = bookings.filter((booking) => booking.status !== "active");

  return (
    <div>
      <div className="mb-6">
        <h1 className="admin-h1">Bookings</h1>
        <p className="admin-muted mt-1">Live queue and past visits.</p>
      </div>

      <section className="mb-10">
        <h2 className="admin-h2 mb-4">Active Queue</h2>
        {activeBookings.length === 0 ? (
          <p className="admin-muted italic">No active bookings right now.</p>
        ) : (
          <div className="admin-card overflow-x-auto !p-0">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="admin-th">Queue #</th>
                  <th className="admin-th">Ticket ID</th>
                  <th className="admin-th">Name</th>
                  <th className="admin-th">Phone</th>
                  <th className="admin-th">Arrival</th>
                  <th className="admin-th">Booked At</th>
                  <th className="admin-th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {activeBookings.map((booking, index) => (
                  <tr key={booking.code}>
                    <td className="admin-td font-semibold text-primary">{index + 1}</td>
                    <td className="admin-td font-mono text-xs">{booking.code}</td>
                    <td className="admin-td">{booking.name}</td>
                    <td className="admin-td">{booking.phone}</td>
                    <td className="admin-td">{booking.arrivalTime}</td>
                    <td className="admin-td text-on-surface-variant">
                      {new Date(booking.bookedAt).toLocaleTimeString()}
                    </td>
                    <td className="admin-td">
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            statusMutation.mutate({ code: booking.code, status: "completed" })
                          }
                          disabled={statusMutation.isPending}
                          className="admin-btn admin-btn-success !px-3 !py-1 !text-xs"
                        >
                          Complete
                        </button>
                        <button
                          onClick={() =>
                            statusMutation.mutate({ code: booking.code, status: "expired" })
                          }
                          disabled={statusMutation.isPending}
                          className="admin-btn admin-btn-danger !px-3 !py-1 !text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="admin-h2 mb-4">Past Bookings</h2>
        {pastBookings.length === 0 ? (
          <p className="admin-muted italic">No past bookings.</p>
        ) : (
          <div className="admin-card overflow-x-auto !p-0 opacity-80">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="admin-th">Ticket ID</th>
                  <th className="admin-th">Name</th>
                  <th className="admin-th">Phone</th>
                  <th className="admin-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {pastBookings.map((booking) => (
                  <tr key={booking.code}>
                    <td className="admin-td font-mono text-xs">{booking.code}</td>
                    <td className="admin-td">{booking.name}</td>
                    <td className="admin-td">{booking.phone}</td>
                    <td className="admin-td capitalize">
                      <span
                        className={
                          booking.status === "completed" ? "text-green-600" : "text-red-600"
                        }
                      >
                        {booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
