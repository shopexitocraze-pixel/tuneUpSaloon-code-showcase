import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createBookingFn, getMyBookingFn, type MyBooking } from "@/fns/booking";
import { getGalleryFn } from "@/fns/gallery";
import { listBookingsFn } from "@/fns/admin";
import type { Booking, GalleryImage } from "@/lib/server/db";

export const queryKeys = {
  gallery: ["gallery"] as const,
  myBooking: (visitorId: string | null) => ["booking", visitorId] as const,
  anyBooking: ["booking"] as const,
  adminBookings: ["admin", "bookings"] as const,
};

export function useGallery() {
  return useQuery<GalleryImage[]>({
    queryKey: queryKeys.gallery,
    queryFn: () => getGalleryFn(),
    staleTime: 30_000,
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
