import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { BOOKING_TTL_MS, SLOT_MS, type MyBooking } from "@/fns/booking";
import { useCreateBooking, useMyBooking } from "@/lib/queries";
import { createVisitorId, readVisitorId } from "@/lib/visitor";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "Ready now!";
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((ms % (1000 * 60)) / 1000);
  return hours > 0 ? `${hours}h ${minutes}m ${seconds}s` : `${minutes}m ${seconds}s`;
}

function bookingExpired(booking: MyBooking): boolean {
  return Date.now() - booking.bookedAt > BOOKING_TTL_MS;
}

export function BookingModal({ isOpen, onClose }: BookingModalProps) {
  const [visitorId, setVisitorId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setVisitorId(readVisitorId() ?? createVisitorId());
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  const { data: booking } = useMyBooking(visitorId, isOpen);
  const createBooking = useCreateBooking();

  useEffect(() => {
    if (!booking) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [booking]);

  if (!isOpen) return null;

  const activeBooking = booking && !bookingExpired(booking) ? booking : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError("");
    if (!visitorId || !name || !phone || !arrivalTime) return;
    createBooking.mutate(
      { visitorId, name, phone, arrivalTime },
      {
        onError: (error) => {
          setSubmitError(
            error instanceof Error && error.message
              ? error.message
              : "We couldn't save your booking. Please try again.",
          );
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md border border-outline-variant/30 bg-surface-lowest p-8 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close booking dialog"
          className="absolute right-4 top-4 text-on-surface-variant transition-colors hover:text-primary"
        >
          <Icon name="close" />
        </button>

        {activeBooking ? (
          <div className="text-center">
            <Icon name="check_circle" className="mb-4 text-[48px] text-primary" />
            <h2 className="headline-sm mb-2 text-on-surface">Booking Confirmed</h2>
            <p className="body-md mb-6 text-on-surface-variant">
              Show this ticket when you arrive.
            </p>

            <div className="mb-6 border border-primary/20 bg-surface-low p-6">
              <p className="label-sm mb-1 uppercase tracking-widest text-on-surface-variant">
                Ticket ID
              </p>
              <p className="display-sm mb-6 text-primary">{activeBooking.code}</p>

              <div className="grid grid-cols-2 gap-4 text-left">
                <div>
                  <p className="label-sm text-on-surface-variant">Queue Ahead</p>
                  <p className="title-md text-on-surface">{activeBooking.queueAhead} Person(s)</p>
                </div>
                <div>
                  <p className="label-sm text-on-surface-variant">Expected Arrival</p>
                  <p className="title-md text-on-surface">{activeBooking.arrivalTime}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-outline-variant/10 pb-4">
                <span className="body-sm text-on-surface-variant">Seat Free In (Est.)</span>
                <span className="title-md text-primary">
                  {formatCountdown(
                    activeBooking.bookedAt + (activeBooking.queueAhead + 1) * SLOT_MS - now,
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="body-sm text-on-surface-variant">Booking Expires In</span>
                <span className="title-md text-on-surface">
                  {formatCountdown(activeBooking.bookedAt + BOOKING_TTL_MS - now)}
                </span>
              </div>
            </div>

            <p className="body-sm mt-6 italic text-on-surface-variant">
              Note: You can only have one active booking per device.
            </p>
          </div>
        ) : (
          <div>
            <h2 className="headline-sm mb-2 text-primary uppercase">Book Appointment</h2>
            <p className="body-sm mb-6 text-on-surface-variant">
              No upfront payment required. Join the queue digitally.
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="booking-name" className="label-sm mb-1 block text-on-surface">
                  Full Name
                </label>
                <input
                  id="booking-name"
                  type="text"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="w-full border border-outline-variant/30 bg-surface-low px-4 py-3 text-on-surface focus:border-primary focus:outline-none"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label htmlFor="booking-phone" className="label-sm mb-1 block text-on-surface">
                  Phone Number
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  required
                  pattern="[0-9]{10}"
                  maxLength={10}
                  title="Please enter exactly 10 digits"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value.replace(/\D/g, ""))}
                  className="w-full border border-outline-variant/30 bg-surface-low px-4 py-3 text-on-surface focus:border-primary focus:outline-none"
                  placeholder="9876543210"
                />
              </div>
              <div>
                <label htmlFor="booking-time" className="label-sm mb-1 block text-on-surface">
                  Expected Arrival Time
                </label>
                <input
                  id="booking-time"
                  type="time"
                  required
                  value={arrivalTime}
                  onChange={(event) => setArrivalTime(event.target.value)}
                  className="w-full border border-outline-variant/30 bg-surface-low px-4 py-3 text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              {submitError ? (
                <p className="body-sm text-red-600" role="alert">
                  {submitError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={createBooking.isPending}
                className="label-md primary-glow mt-4 w-full rounded-full bg-primary py-4 uppercase tracking-widest text-primary-foreground transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {createBooking.isPending ? "Joining…" : "Join Queue"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
