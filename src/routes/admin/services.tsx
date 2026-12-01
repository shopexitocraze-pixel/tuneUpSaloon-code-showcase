import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { saveMenuFn } from "@/fns/menu";
import { queryKeys, useMenu } from "@/lib/queries";
import type { Menu } from "@/lib/server/db";

export const Route = createFileRoute("/admin/services")({
  component: ServicesPage,
});

function ServicesPage() {
  const queryClient = useQueryClient();
  const { data: menu = undefined } = useMenu();

  // Local draft of the pricing menu. While pristine it mirrors whatever the query
  // returns (placeholder → fetched values); once the admin types, it stops syncing
  // so an in-flight fetch can never clobber their edits.
  const [menuDraft, setMenuDraft] = useState<Menu | null>(null);
  const [menuDirty, setMenuDirty] = useState(false);
  useEffect(() => {
    if (!menuDirty && menu) setMenuDraft(menu);
  }, [menu, menuDirty]);
  const currentMenu = menuDraft ?? menu;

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
      if (!base) return previous;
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
      if (!base) return previous;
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

  if (!currentMenu) {
    return <p className="admin-muted italic">Loading menu…</p>;
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="admin-h1">Services &amp; Pricing</h1>
        <p className="admin-muted mt-1">
          Core services and the combo offer shown on the home page.
        </p>
      </div>

      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <div className="admin-card">
          <p className="admin-label">Core Services</p>
          <div className="space-y-3">
            {currentMenu.services.map((service, index) => (
              <div key={index} className="grid grid-cols-[1fr_120px] gap-3">
                <input
                  type="text"
                  aria-label={`Core service ${index + 1} name`}
                  value={service.name}
                  maxLength={80}
                  onChange={(event) => updateService(index, "name", event.target.value)}
                  className="admin-input"
                />
                <input
                  type="text"
                  aria-label={`Core service ${index + 1} price`}
                  value={service.price}
                  maxLength={24}
                  onChange={(event) => updateService(index, "price", event.target.value)}
                  className="admin-input"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="admin-card">
          <p className="admin-label">Combo Offer</p>
          <div className="space-y-4">
            <label className="block">
              <span className="admin-label">Title</span>
              <input
                type="text"
                value={currentMenu.combo.title}
                maxLength={80}
                onChange={(event) => updateCombo("title", event.target.value)}
                className="admin-input"
              />
            </label>
            <label className="block">
              <span className="admin-label">Price</span>
              <input
                type="text"
                value={currentMenu.combo.price}
                maxLength={24}
                onChange={(event) => updateCombo("price", event.target.value)}
                className="admin-input"
              />
            </label>
            <p className="admin-muted">Subtitle below the title on the home page stays fixed.</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          onClick={() => saveMenu.mutate(currentMenu)}
          disabled={saveMenu.isPending || !menuDirty}
          className="admin-btn admin-btn-primary"
        >
          {saveMenu.isPending ? "Saving…" : "Save Changes"}
        </button>
        {menuStatus ? (
          <p
            role="status"
            className={`text-sm ${saveMenu.isError ? "text-red-600" : "admin-muted"}`}
          >
            {menuStatus}
          </p>
        ) : null}
      </div>
    </div>
  );
}
