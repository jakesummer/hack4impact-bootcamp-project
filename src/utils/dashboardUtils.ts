// helpers for the Volunteer/Admin dashboard

/** Account types that get the admin links. Change this if your team uses a different name. */
export const ADMIN_ACCOUNT_TYPES = ['admin'];

export function isAdminAccount(accountType: string | undefined | null): boolean {
  return !!accountType && ADMIN_ACCOUNT_TYPES.includes(accountType);
}

export interface NavLinkItem {
  label: string;
  to: string;
}

/** Links in the top nav bar. Admins get two extra pages. */
export function navLinksFor(isAdmin: boolean): NavLinkItem[] {
  const links: NavLinkItem[] = [
    { label: 'Home', to: '/' },
    { label: 'Donations', to: '/donations' },
    { label: 'Events', to: '/events' },
    { label: 'Wishlists', to: '/wishlist' },
    { label: 'Matching', to: '/matching' },
  ];
  if (isAdmin) {
    links.push(
      { label: 'Volunteers', to: '/volunteers' },
      { label: 'Manage events', to: '/events/manage' },
    );
  }
  return links;
}

/* ---------------- wishlist completion statistic ---------------- */

export interface WishlistStats {
  totalWishlists: number;
  completeWishlists: number;
  totalItems: number;
  fulfilledItems: number;
  /** % of all requested gifts that are fulfilled (0–100) */
  percent: number;
}

/**
 * Works out how many wishlist gifts are fulfilled.
 *
 * Expected Firestore shape for each document in "wishlists":
 *   { items: [ { name: "Lego", fulfilled: true }, { name: "Jacket", fulfilled: false } ] }
 * An item also counts as fulfilled if it has `matched: true`.
 * A wishlist with no `items` array counts as one gift, fulfilled if the
 * document itself has `fulfilled: true` or `status: "fulfilled"`.
 *
 * If your team stores wishlists differently, this is the only function to change.
 */
export function wishlistStats(wishlists: Record<string, unknown>[]): WishlistStats {
  let totalItems = 0;
  let fulfilledItems = 0;
  let completeWishlists = 0;

  for (const w of wishlists) {
    const items = Array.isArray(w.items) ? (w.items as Record<string, unknown>[]) : null;
    if (items) {
      const done = items.filter((i) => i?.fulfilled === true || i?.matched === true).length;
      totalItems += items.length;
      fulfilledItems += done;
      if (items.length > 0 && done === items.length) completeWishlists++;
    } else {
      const done = w.fulfilled === true || w.status === 'fulfilled';
      totalItems += 1;
      if (done) {
        fulfilledItems += 1;
        completeWishlists++;
      }
    }
  }

  return {
    totalWishlists: wishlists.length,
    completeWishlists,
    totalItems,
    fulfilledItems,
    percent: totalItems ? Math.round((fulfilledItems / totalItems) * 100) : 0,
  };
}

/** First name for the welcome line: "Alex Rivera" -> "Alex"; falls back to the email name. */
export function firstName(displayName: string | null | undefined, email: string | null | undefined): string {
  const name = displayName?.trim();
  if (name) return name.split(/\s+/)[0] ?? name;
  const fromEmail = email?.split('@')[0];
  return fromEmail || 'friend';
}