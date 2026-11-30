// Types + pure helpers for the Donations page 

export const DONATION_CATEGORIES = ['Toys', 'Clothes', 'Activity', 'Other'] as const;
export type DonationCategory = (typeof DONATION_CATEGORIES)[number];
export type MatchFilter = 'all' | 'matched' | 'unmatched';

/** A donation as stored in the Firestore "donations" collection. */
export interface Donation {
  id: string;
  itemName: string;
  description: string;
  category: DonationCategory;
  quantity: number;
  /* "YYYY-MM-DD" — stored as a string so date filters are simple string comparisons */
  dateLogged: string;
  /** uid of the volunteer who logged it */
  loggedBy: string;
  /** name kept on the record so the log still reads well if the user is deleted */
  loggedByName: string;
  matched: boolean;
  matchedBy: string | null;
  /** milliseconds; used to break ties when two donations share a date */
  createdAtMs: number;
}

/** What the Log Donation form produces after validation. */
export type DonationFormValues = Pick<Donation, 'itemName' | 'description' | 'category' | 'quantity' | 'dateLogged'>;

/** Raw form input (everything is a string in a form). */
export interface DonationFormInput {
  itemName: string;
  description: string;
  category: string;
  quantity: string;
  dateLogged: string;
}

export type DonationFormErrors = Partial<Record<keyof DonationFormInput, string>>;

export interface DonationFilters {
  search: string;
  categories: DonationCategory[];
  dateFrom: string;
  dateTo: string;
  status: MatchFilter;
}

export const EMPTY_FILTERS: DonationFilters = { search: '', categories: [], dateFrom: '', dateTo: '', status: 'all' };

/* ---------- dates ---------- */

/** Today as "YYYY-MM-DD" in local time (toISOString would use UTC and can be off by a day). */
export function todayISO(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return n + (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}

/** "2026-12-10" -> "Dec. 10th" (matches the Figma mockup) */
export function formatDonationDate(iso: string): string {
  if (!isValidISODate(iso)) return '';
  const [, m, d] = iso.split('-').map(Number) as [number, number, number];
  return `${MONTHS[m - 1]} ${ordinal(d)}`;
}

/* ---------- validation ---------- */

export type ValidationResult =
  | { ok: true; errors: DonationFormErrors; values: DonationFormValues }
  | { ok: false; errors: DonationFormErrors; values: null };

export function validateDonation(input: DonationFormInput, now: Date = new Date()): ValidationResult {
  const errors: DonationFormErrors = {};
  const itemName = input.itemName.trim();
  const description = input.description.trim();
  const category = input.category.trim();
  const dateLogged = input.dateLogged.trim();
  const quantity = Number(input.quantity);

  if (!itemName) errors.itemName = 'Item name is required.';
  else if (itemName.length > 80) errors.itemName = 'Keep it under 80 characters.';

  if (description.length > 120) errors.description = 'Keep it under 120 characters.';

  if (!(DONATION_CATEGORIES as readonly string[]).includes(category)) errors.category = 'Pick a category.';

  if (!isValidISODate(dateLogged)) errors.dateLogged = 'Enter a valid date.';
  else if (dateLogged > todayISO(now)) errors.dateLogged = 'Date can’t be in the future.';

  if (input.quantity.trim() === '' || Number.isNaN(quantity)) errors.quantity = 'Quantity is required.';
  else if (!Number.isInteger(quantity) || quantity < 1) errors.quantity = 'Use a whole number of 1 or more.';
  else if (quantity > 10000) errors.quantity = 'That looks too large — double-check it.';

  if (Object.keys(errors).length > 0) return { ok: false, errors, values: null };
  return {
    ok: true,
    errors,
    values: { itemName, description, category: category as DonationCategory, quantity, dateLogged },
  };
}

/* ---------- filtering & sorting ---------- */

/** Search matches the item name or the description line under it (case-insensitive). */
export function filterDonations(list: Donation[], f: DonationFilters): Donation[] {
  const q = f.search.trim().toLowerCase();
  const cats = f.categories.length ? new Set(f.categories) : null;
  return list.filter((d) => {
    if (q && !d.itemName.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) return false;
    if (cats && !cats.has(d.category)) return false;
    if (f.dateFrom && d.dateLogged < f.dateFrom) return false;
    if (f.dateTo && d.dateLogged > f.dateTo) return false;
    if (f.status === 'matched' && !d.matched) return false;
    if (f.status === 'unmatched' && d.matched) return false;
    return true;
  });
}

/** How many filter groups are active (for the badge on the Filter button). Search not counted. */
export function activeFilterCount(f: DonationFilters): number {
  return (f.categories.length ? 1 : 0) + (f.dateFrom || f.dateTo ? 1 : 0) + (f.status !== 'all' ? 1 : 0);
}

/** Newest first; ties broken by when they were entered. */
export function sortDonations(list: Donation[]): Donation[] {
  return [...list].sort((a, b) => b.dateLogged.localeCompare(a.dateLogged) || b.createdAtMs - a.createdAtMs);
}