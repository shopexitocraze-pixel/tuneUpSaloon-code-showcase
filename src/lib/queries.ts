import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createBookingFn, getMyBookingFn, type MyBooking } from "@/fns/booking";
import { getGalleryFn } from "@/fns/gallery";
import { getMenuFn } from "@/fns/menu";
import { listBookingsFn } from "@/fns/admin";
import { listBillsFn } from "@/fns/billing";
import { listUsersFn } from "@/fns/users";
import type { AdminUser, Bill, Booking, GalleryImage, Menu } from "@/lib/server/db";
import { DEFAULT_MENU } from "@/lib/server/menuDefaults";

export const queryKeys = {
  gallery: ["gallery"] as const,
  menu: ["menu"] as const,
  bills: ["admin", "bills"] as const,
  myBooking: (visitorId: string | null) => ["booking", visitorId] as const,
  anyBooking: ["booking"] as const,
  adminBookings: ["admin", "bookings"] as const,
  users: ["admin", "users"] as const,
};

export function useGallery() {
  return useQuery<GalleryImage[]>({
    queryKey: queryKeys.gallery,
    queryFn: () => getGalleryFn(),
    staleTime: 30_000,
  });
}

/**
 * Pricing menu (Core Services + combo). `placeholderData` renders the defaults
 * synchronously so the section never flashes empty while the query is in flight.
 */
export function useMenu() {
  return useQuery<Menu>({
    queryKey: queryKeys.menu,
    queryFn: () => getMenuFn(),
    staleTime: 30_000,
    placeholderData: DEFAULT_MENU,
  });
}

export function useMyBooking(visitorId: string | null, enabled: boolean) {
  return useQuery<MyBooking | null>({
    queryKey: queryKeys.myBooking(visitorId),
    queryFn: () => getMyBookingFn({ data: { visitorId: visitorId ?? "" } }),
    enabled: enabled && Boolean(visitorId),
    refetchInterval: 10_000,
    retry: false,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { visitorId: string; name: string; phone: string; arrivalTime: string }) =>
      createBookingFn({ data: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anyBooking });
    },
  });
}

export function useAdminBookings(enabled: boolean, refetchInterval = 5000) {
  return useQuery<Booking[]>({
    queryKey: queryKeys.adminBookings,
    queryFn: () => listBookingsFn(),
    enabled,
    refetchInterval,
    retry: false,
  });
}

/** All bills, newest first — feeds the billing table, revenue totals and CSV export. */
export function useBills(enabled: boolean) {
  return useQuery<Bill[]>({
    queryKey: queryKeys.bills,
    queryFn: () => listBillsFn(),
    enabled,
    staleTime: 15_000,
    retry: false,
  });
}

/** Admin user list (admin role only — staff calls fail at the server). */
export function useUsers(enabled: boolean) {
  return useQuery<AdminUser[]>({
    queryKey: queryKeys.users,
    queryFn: () => listUsersFn(),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}
