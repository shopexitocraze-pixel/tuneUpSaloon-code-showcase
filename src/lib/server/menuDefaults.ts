import type { Menu } from "./db";

/**
 * Canonical copy of the pricing menu — the site renders this whenever MongoDB has
 * no menu document yet (fresh database, or Atlas unreachable).
 *
 * Edit `src/fns/menu.ts` consumers, not this file, to change what's stored;
 * admins edit the live values from /admin → Services & Pricing.
 */
export const DEFAULT_MENU: Menu = {
  services: [
    { name: "Hair Cut", price: "₹150" },
    { name: "Kids Hair Cut", price: "₹150" },
    { name: "Beard Trim", price: "₹70" },
    { name: "Shaving", price: "₹70" },
    { name: "Hair Styling", price: "₹250" },
    { name: "Hair Colour", price: "₹250+" },
    { name: "Facial", price: "₹299" },
    { name: "Hair Spa", price: "₹399" },
  ],
  combo: { title: "Haircut + Beard", price: "₹200" },
};
