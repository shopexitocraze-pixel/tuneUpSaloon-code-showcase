import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { loginFn, logoutFn, meFn, updateBookingStatusFn } from "@/fns/admin";
import { addGalleryImageFn, getGalleryFn, removeGalleryImageFn } from "@/fns/gallery";
import { saveMenuFn } from "@/fns/menu";
import { BillingSection } from "@/components/admin/BillingSection";
import { queryKeys, useAdminBookings, useMenu } from "@/lib/queries";
import { Icon } from "@/components/site/Icon";
import type { GalleryImage, Menu } from "@/lib/server/db";
import { DEFAULT_MENU } from "@/lib/server/menuDefaults";

export const Route = createFileRoute("/admin")({
  // Runs server-side during SSR, so the login form / dashboard is in the HTML.
  loader: () => meFn(),
  component: AdminPanel,
});

function AdminPanel() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = Route.useLoaderData();

  const refreshSession = () => {
    void router.invalidate();
    void queryClient.invalidateQueries({ queryKey: queryKeys.gallery });
    void queryClient.invalidateQueries({ queryKey: queryKeys.menu });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminBookings });
  };

  if (!session.authenticated) {
    return <LoginScreen onLogin={refreshSession} />;
  }

  return <Dashboard onLogout={refreshSession} />;
}

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const login = useMutation({
    mutationFn: (value: string) => loginFn({ data: { password: value } }),
    onSuccess: (result) => {
      if (result.ok) {
        setError("");
        onLogin();
      } else {
        setError("Incorrect password.");
      }
    },
    onError: (cause) =>
      // Surface config problems (empty/missing ADMIN_PASSWORD) instead of a generic
      // retry message — "try again" is useless when the server can't read the secret.
      setError(
        cause instanceof Error && cause.message.startsWith("Missing environment variable")
          ? cause.message
          : "Login failed. Please try again.",
      ),
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          login.mutate(password);
        }}
        className="w-full max-w-sm border border-outline-variant/30 bg-surface-lowest p-8 shadow-xl"
      >
        <h1 className="headline-sm mb-2 uppercase text-primary">Admin Login</h1>
        <p className="body-sm mb-6 text-on-surface-variant">
          Enter the dashboard password to manage bookings and the gallery.
        </p>

        <label htmlFor="admin-password" className="label-sm mb-1 block text-on-surface">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          autoFocus
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mb-4 w-full border border-outline-variant/30 bg-surface-low px-4 py-3 text-on-surface focus:border-primary focus:outline-none"
          placeholder="••••••••"
        />

        {error ? (
          <p className="body-sm mb-4 text-red-600" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={login.isPending}
          className="label-md w-full rounded-full bg-primary py-3 uppercase tracking-widest text-primary-foreground transition-all hover:brightness-110 disabled:opacity-60"
        >
          {login.isPending ? "Signing in…" : "Sign In"}
        </button>
      </form>
    </div>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const queryClient = useQueryClient();
  const { data: bookings = [] } = useAdminBookings(true, 5000);
  const { data: galleryImages = [] } = useQuery<GalleryImage[]>({
    queryKey: queryKeys.gallery,
    queryFn: () => getGalleryFn(),
  });
  const { data: menu = DEFAULT_MENU } = useMenu();

  // Local draft of the pricing menu. While pristine it mirrors whatever the query
  // returns (placeholder → fetched values); once the admin types, it stops syncing
  // so an in-flight fetch can never clobber their edits.
  const [menuDraft, setMenuDraft] = useState<Menu | null>(null);
  const [menuDirty, setMenuDirty] = useState(false);
  useEffect(() => {
    if (!menuDirty) setMenuDraft(menu);
  }, [menu, menuDirty]);
  const currentMenu = menuDraft ?? menu;

  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");

  const logout = useMutation({
    mutationFn: () => logoutFn(),
    onSuccess: onLogout,
  });

  const statusMutation = useMutation({
    mutationFn: (input: { code: string; status: "completed" | "expired" }) =>
      updateBookingStatusFn({ data: input }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.adminBookings }),
  });

  const addImage = useMutation({
    mutationFn: (input: { url: string; alt: string }) => addGalleryImageFn({ data: input }),
    onSuccess: () => {
      setNewImageUrl("");
      setNewImageAlt("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.gallery });
    },
  });

  const removeImage = useMutation({
    mutationFn: (id: string) => removeGalleryImageFn({ data: { id } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.gallery }),
  });

  const saveMenu = useMutation({
    mutationFn: (input: Menu) => saveMenuFn({ data: input }),
    onSuccess: () => {
      setMenuDirty(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.menu });
    },
  });

  const updateService = (index: number, field: "name" | "price", value: string) => {
    setMenuDirty(true);
    saveMenu.reset();
    setMenuDraft((previous) => {
      const base = previous ?? menu;
      return {
        ...base,
        services: base.services.map((service, i) =>
          i === index ? { ...service, [field]: value } : service,
        ),
      };
    });
  };

  const updateCombo = (field: "title" | "price", value: string) => {
    setMenuDirty(true);
    saveMenu.reset();
    setMenuDraft((previous) => {
      const base = previous ?? menu;
      return { ...base, combo: { ...base.combo, [field]: value } };
    });
  };

  const menuStatus = saveMenu.isPending
    ? "Saving…"
    : saveMenu.isError
      ? (saveMenu.error instanceof Error ? saveMenu.error.message : "Save failed.").slice(0, 200)
      : menuDirty
        ? "Unsaved changes"
        : saveMenu.isSuccess
          ? "Saved."
          : "";

  const activeBookings = bookings
    .filter((booking) => booking.status === "active")
    .sort((a, b) => a.bookedAt - b.bookedAt);
  const pastBookings = bookings.filter((booking) => booking.status !== "active");

  const navLinks = [
    { id: "bookings", label: "Bookings" },
    { id: "billing", label: "Billing" },
    { id: "services", label: "Services" },
    { id: "gallery", label: "Gallery" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <nav className="sticky top-0 z-30 border-b border-outline-variant/20 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-8 py-4">
          <span className="label-md uppercase tracking-widest text-primary">Tune Up Admin</span>
          <div className="flex flex-wrap gap-6">
            {navLinks.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className="label-md uppercase tracking-widest text-on-surface-variant transition-colors hover:text-primary"
              >
                {link.label}
              </a>
            ))}
          </div>
          <button
            onClick={() => logout.mutate()}
            className="label-md border border-outline-variant/40 px-4 py-2 uppercase tracking-widest text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            Log out
          </button>
        </div>
      </nav>

      <div className="mx-auto max-w-5xl px-8 py-8">
        <div className="mb-8 border-b border-primary/20 pb-4">
          <h1 className="display-sm uppercase tracking-widest text-primary">Admin Dashboard</h1>
        </div>

        <div id="bookings" className="mb-12 scroll-mt-24">
          <h2 className="headline-sm mb-6 text-on-surface">Active Queue</h2>
          {activeBookings.length === 0 ? (
            <p className="body-md italic text-on-surface-variant">No active bookings right now.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline-variant/30 text-sm uppercase tracking-wider text-on-surface-variant">
                    <th className="p-4">Queue #</th>
                    <th className="p-4">Ticket ID</th>
                    <th className="p-4">Name</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Arrival Time</th>
                    <th className="p-4">Booked At</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeBookings.map((booking, index) => (
                    <tr
                      key={booking.code}
                      className="border-b border-outline-variant/10 text-on-surface transition-colors hover:bg-surface-low"
                    >
                      <td className="p-4 font-bold text-primary">{index + 1}</td>
                      <td className="p-4 font-mono">{booking.code}</td>
                      <td className="p-4">{booking.name}</td>
                      <td className="p-4">{booking.phone}</td>
                      <td className="p-4">{booking.arrivalTime}</td>
                      <td className="p-4 text-sm text-on-surface-variant">
                        {new Date(booking.bookedAt).toLocaleTimeString()}
                      </td>
                      <td className="p-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              statusMutation.mutate({ code: booking.code, status: "completed" })
                            }
                            className="border border-green-600/30 bg-green-600/20 px-3 py-1 text-sm text-green-500 transition-colors hover:bg-green-600/40"
                          >
                            Complete
                          </button>
                          <button
                            onClick={() =>
                              statusMutation.mutate({ code: booking.code, status: "expired" })
                            }
                            className="border border-red-600/30 bg-red-600/20 px-3 py-1 text-sm text-red-500 transition-colors hover:bg-red-600/40"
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
        </div>

        <div>
          <h2 className="headline-sm mb-6 text-on-surface">Past Bookings</h2>
          {pastBookings.length === 0 ? (
            <p className="body-md italic text-on-surface-variant">No past bookings.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left opacity-70">
                <thead>
                  <tr className="border-b border-outline-variant/30 text-sm uppercase tracking-wider text-on-surface-variant">
                    <th className="p-4">Ticket ID</th>
                    <th className="p-4">Name</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pastBookings.map((booking) => (
                    <tr
                      key={booking.code}
                      className="border-b border-outline-variant/10 text-on-surface"
                    >
                      <td className="p-4 font-mono">{booking.code}</td>
                      <td className="p-4">{booking.name}</td>
                      <td className="p-4">{booking.phone}</td>
                      <td className="p-4 capitalize">
                        <span
                          className={
                            booking.status === "completed" ? "text-green-500" : "text-red-500"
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
        </div>

        <BillingSection />

        <div id="services" className="mt-16 scroll-mt-24">
          <h2 className="headline-sm mb-6 border-b border-outline-variant/20 pb-2 text-on-surface">
            Services &amp; Pricing
          </h2>

          <div className="mb-6 grid gap-8 md:grid-cols-2">
            <div>
              <p className="label-md mb-4 text-on-surface-variant">Core Services</p>
              <div className="space-y-3">
                {currentMenu.services.map((service, index) => (
                  <div key={index} className="grid grid-cols-[1fr_110px] gap-3">
                    <input
                      type="text"
                      aria-label={`Core service ${index + 1} name`}
                      value={service.name}
                      maxLength={80}
                      onChange={(event) => updateService(index, "name", event.target.value)}
                      className="border border-outline-variant/40 bg-surface-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                    />
                    <input
                      type="text"
                      aria-label={`Core service ${index + 1} price`}
                      value={service.price}
                      maxLength={24}
                      onChange={(event) => updateService(index, "price", event.target.value)}
                      className="border border-outline-variant/40 bg-surface-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="label-md mb-4 text-on-surface-variant">Combo Offer</p>
              <div className="space-y-3">
                <label className="block">
                  <span className="body-sm mb-1 block text-on-surface-variant">Title</span>
                  <input
                    type="text"
                    value={currentMenu.combo.title}
                    maxLength={80}
                    onChange={(event) => updateCombo("title", event.target.value)}
                    className="w-full border border-outline-variant/40 bg-surface-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="body-sm mb-1 block text-on-surface-variant">Price</span>
                  <input
                    type="text"
                    value={currentMenu.combo.price}
                    maxLength={24}
                    onChange={(event) => updateCombo("price", event.target.value)}
                    className="w-full border border-outline-variant/40 bg-surface-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
                <p className="body-sm text-on-surface-variant opacity-70">
                  Subtitle below the title on the home page stays fixed.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => saveMenu.mutate(currentMenu)}
              disabled={saveMenu.isPending}
              className="bg-primary px-6 py-2 uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {saveMenu.isPending ? "Saving…" : "Save Changes"}
            </button>
            {menuStatus ? (
              <p
                role="status"
                className={`body-sm ${
                  saveMenu.isError ? "text-red-600" : "text-on-surface-variant"
                }`}
              >
                {menuStatus}
              </p>
            ) : null}
          </div>
        </div>

        <div id="gallery" className="mt-16 scroll-mt-24">
          <h2 className="headline-sm mb-6 text-on-surface">Gallery Management</h2>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!newImageUrl.trim()) return;
              addImage.mutate({ url: newImageUrl.trim(), alt: newImageAlt.trim() });
            }}
            className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label htmlFor="imageUrl" className="label-md mb-2 block text-on-surface-variant">
                Image URL
              </label>
              <input
                id="imageUrl"
                type="url"
                required
                value={newImageUrl}
                onChange={(event) => setNewImageUrl(event.target.value)}
                placeholder="https://example.com/image.jpg"
                className="w-full border border-outline-variant/40 bg-surface-lowest px-4 py-2 text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex-1">
              <label htmlFor="imageAlt" className="label-md mb-2 block text-on-surface-variant">
                Description (Alt Text)
              </label>
              <input
                id="imageAlt"
                type="text"
                value={newImageAlt}
                onChange={(event) => setNewImageAlt(event.target.value)}
                placeholder="Brief description of the style"
                className="w-full border border-outline-variant/40 bg-surface-lowest px-4 py-2 text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={addImage.isPending}
              className="h-[42px] bg-primary px-6 py-2 uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {addImage.isPending ? "Adding…" : "Add Image"}
            </button>
          </form>

          {galleryImages.length === 0 ? (
            <p className="body-md italic text-on-surface-variant">No images in gallery.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {galleryImages.map((img) => (
                <div
                  key={img.id}
                  className="group relative aspect-square overflow-hidden rounded-sm border border-outline-variant/20 bg-surface-lowest"
                >
                  <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={() => removeImage.mutate(img.id)}
                      className="rounded-full bg-red-500/90 p-3 text-white transition-colors hover:bg-red-600"
                      title="Delete Image"
                    >
                      <Icon name="delete" className="text-[24px]" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
