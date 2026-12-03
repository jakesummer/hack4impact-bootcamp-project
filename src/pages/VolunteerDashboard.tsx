import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import useAuth from '../hooks/useAuth';
import './VolunteerDashboard.css';

/* ---------------- helpers ---------------- */

/** Account types that count as admin (matches the NavBar). */
const isAdminAccount = (accountType: string | undefined | null) => accountType === 'admin';

interface WishlistStats {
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
**/

function wishlistStats(wishlists: Record<string, unknown>[]): WishlistStats {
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
function firstName(displayName: string | null | undefined, email: string | null | undefined): string {
  const name = displayName?.trim();
  if (name) return name.split(/\s+/)[0] ?? name;
  const fromEmail = email?.split('@')[0];
  return fromEmail || 'friend';
}

interface DonationCounts {
  loggedByMe: number;
  matchedByMe: number;
  notMatched: number;
}

export default function VolunteerDashboard() {
  const { currentUser, userData } = useAuth();
  const isAdmin = isAdminAccount(userData?.accountType);
  const uid = currentUser?.uid ?? '';

  const [wishlists, setWishlists] = useState<WishlistStats | null>(null);
  const [wishlistError, setWishlistError] = useState(false);
  const [counts, setCounts] = useState<DonationCounts | null>(null);

  // Wishlist completion statistic (live)
  useEffect(() => {
    return onSnapshot(
      collection(db, 'wishlists'),
      (snap) => {
        setWishlists(wishlistStats(snap.docs.map((d) => d.data())));
        setWishlistError(false);
      },
      (err) => {
        console.error(err);
        setWishlistError(true);
      },
    );
  }, []);

  // My donation numbers (live), from the same "donations" collection as the Donations page
  useEffect(() => {
    return onSnapshot(
      collection(db, 'donations'),
      (snap) => {
        const docs = snap.docs.map((d) => d.data());
        setCounts({
          loggedByMe: docs.filter((d) => d.loggedBy === uid).length,
          matchedByMe: docs.filter((d) => d.matchedBy === uid).length,
          notMatched: docs.filter((d) => !d.matched).length,
        });
      },
      (err) => console.error(err),
    );
  }, [uid]);

  const stats: [string, number | string][] = [
    ['Donations Logged', counts?.loggedByMe ?? '–'],
    ['Gifts Matched', counts?.matchedByMe ?? '–'],
  ];
  if (isAdmin) stats.push(['Donations Not Matched', counts?.notMatched ?? '–']);

  return (
    <main className="vd">
      <header className="vd-head">
        <h1 className="vd-title">Welcome back, {firstName(currentUser?.displayName, currentUser?.email)}</h1>
        <p>Let’s spread some holiday cheer!</p>
      </header>

      <div className="vd-actions">
        <Link className="vd-btn" to="/donations"><PlusIcon /> Log Donation</Link>
        <Link className="vd-btn" to="/events"><CalendarIcon /> Event Signup</Link>
        <Link className="vd-btn" to="/matching"><GiftIcon /> Gift Matching</Link>
        <Link className="vd-btn" to="/wishlist"><ListIcon /> View Wishlists</Link>
      </div>

      {isAdmin && (
        <section className="vd-admin" aria-label="Admin tools">
          <strong>Admin tools</strong>
          <Link className="vd-btn vd-btn-dark" to="/volunteers">Manage volunteers</Link>
          <Link className="vd-btn vd-btn-dark" to="/events/manage">Manage events</Link>
        </section>
      )}

      <section className="vd-card vd-progress" aria-labelledby="vd-wl-title">
        <div className="vd-big">{wishlists ? `${wishlists.percent}%` : '–'}</div>
        <div>
          <h2 id="vd-wl-title">Wishlist progress</h2>
          {wishlistError ? (
            <p className="vd-error">Couldn’t load wishlists. Check Firestore permissions for “wishlists”.</p>
          ) : (
            <>
              <p className="vd-muted">of requested gifts have been fulfilled</p>
              <div
                className="vd-bar"
                role="progressbar"
                aria-labelledby="vd-wl-title"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={wishlists?.percent ?? 0}
              >
                <span style={{ width: `${wishlists?.percent ?? 0}%` }} />
              </div>
              {wishlists && (
                <p className="vd-detail">
                  <span>{wishlists.completeWishlists} of {wishlists.totalWishlists} wishlists fully fulfilled</span>
                  <span>{wishlists.fulfilledItems} of {wishlists.totalItems} gifts matched</span>
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <section className="vd-stats" aria-label="My stats">
        {stats.map(([label, value]) => (
          <div className="vd-card vd-stat" key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </section>
    </main>
  );
}

/* ---------------- icons ---------------- */
const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);
const CalendarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm-2 8h14v10H5V10Zm2 2v3h3v-3H7Z" /></svg>
);
const GiftIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 7h-2.2A3 3 0 0 0 12 3.8 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3h8V7h2v4h8V8a1 1 0 0 0-1-1ZM4 13v7a1 1 0 0 0 1 1h6v-8H4Zm9 8h6a1 1 0 0 0 1-1v-7h-7v8Z" /></svg>
);
const ListIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M8.5 10h1M12 10h4M8.5 14h1M12 14h4" /></svg>
);