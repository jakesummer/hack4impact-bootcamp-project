import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc,
  type DocumentData, type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import useAuth from '../hooks/useAuth';
import {
  DONATION_CATEGORIES, EMPTY_FILTERS, activeFilterCount, filterDonations, formatDonationDate,
  sortDonations, todayISO, validateDonation,
  type Donation, type DonationCategory, type DonationFilters, type DonationFormErrors,
  type DonationFormInput, type MatchFilter,
} from '../pages/donationUtils.ts';
import './DonationsPage.css';

const DONATIONS = 'donations'; // Firestore collection name

/** Firestore document -> Donation (with safe defaults for missing fields). */
function fromDoc(snap: QueryDocumentSnapshot<DocumentData>): Donation {
  const d = snap.data();
  return {
    id: snap.id,
    itemName: String(d.itemName ?? ''),
    description: String(d.description ?? ''),
    category: (DONATION_CATEGORIES as readonly string[]).includes(d.category) ? d.category : 'Other',
    quantity: Number(d.quantity ?? 0),
    dateLogged: String(d.dateLogged ?? ''),
    loggedBy: String(d.loggedBy ?? ''),
    loggedByName: String(d.loggedByName ?? 'Unknown'),
    matched: Boolean(d.matched),
    matchedBy: d.matchedBy ?? null,
    // serverTimestamp() is null for a moment right after writing, so fall back to "now"
    createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
  };
}

interface Toast {
  message: string;
  undo?: () => void;
}

export default function DonationsPage() {
  const { currentUser: user } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<DonationFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Donation | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  // Live updates: everyone sees new donations without refreshing.
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, DONATIONS),
      (snap) => {
        setDonations(snap.docs.map(fromDoc));
        setLoading(false);
        setLoadError(null);
      },
      (err) => {
        console.error(err);
        setLoadError('Couldn’t load donations. Check your connection or Firestore permissions.');
        setLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  // Toast disappears after 6 seconds
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Close the ⋯ menu when clicking anywhere else or pressing Escape
  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenuId]);

  const visible = useMemo(() => sortDonations(filterDonations(donations, filters)), [donations, filters]);
  const filterCount = activeFilterCount(filters);

  const openNewForm = () => { setEditing(null); setFormOpen(true); };
  const openEditForm = (d: Donation) => { setEditing(d); setFormOpen(true); };

  async function toggleMatched(d: Donation) {
    try {
      await updateDoc(doc(db, DONATIONS, d.id), {
        matched: !d.matched,
        matchedBy: d.matched ? null : user?.uid ?? null,
      });
      setToast({ message: `${d.itemName} marked as ${d.matched ? 'not matched' : 'matched'}.` });
    } catch (err) {
      console.error(err);
      setToast({ message: 'Couldn’t update that donation. Try again.' });
    }
  }

  async function remove(d: Donation) {
    try {
      await deleteDoc(doc(db, DONATIONS, d.id));
      const { id, createdAtMs, ...rest } = d;
      setToast({
        message: `Deleted ${d.itemName}.`,
        undo: () => { void setDoc(doc(db, DONATIONS, id), { ...rest, createdAt: new Date(createdAtMs) }); },
      });
    } catch (err) {
      console.error(err);
      setToast({ message: 'Couldn’t delete that donation. Try again.' });
    }
  }

  const updateFilter = <K extends keyof DonationFilters>(key: K, value: DonationFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const toggleCategory = (c: DonationCategory) =>
    setFilters((f) => ({
      ...f,
      categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c],
    }));

  return (
    <main className="dp">
      <header className="dp-head">
        <h1 className="dp-title">Donation</h1>
        <p>All donations received get logged here</p>
      </header>

      <div className="dp-toolbar">
        <div className="dp-search">
          <SearchIcon />
          <label htmlFor="dp-search" className="dp-sr">Search all donations</label>
          <input
            id="dp-search"
            type="search"
            placeholder="Search all donations"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            autoComplete="off"
          />
        </div>
        <button
          type="button"
          className="dp-btn dp-btn-outline"
          aria-expanded={showFilters}
          aria-controls="dp-filters"
          onClick={() => setShowFilters((s) => !s)}
        >
          <FilterIcon /> Filter {filterCount > 0 && <span className="dp-badge">{filterCount}</span>}
        </button>
        <button type="button" className="dp-btn dp-btn-primary" onClick={openNewForm}>
          <PlusIcon /> Log Donation
        </button>
      </div>

      {showFilters && (
        <section id="dp-filters" className="dp-card dp-filters" aria-label="Filters">
          <fieldset>
            <legend>Category</legend>
            <div className="dp-checks">
              {DONATION_CATEGORIES.map((c) => (
                <label key={c} className={filters.categories.includes(c) ? 'on' : ''}>
                  <input type="checkbox" checked={filters.categories.includes(c)} onChange={() => toggleCategory(c)} />
                  {c}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Matching status</legend>
            <select
              aria-label="Matching status"
              value={filters.status}
              onChange={(e) => updateFilter('status', e.target.value as MatchFilter)}
            >
              <option value="all">All</option>
              <option value="unmatched">Not matched</option>
              <option value="matched">Matched</option>
            </select>
          </fieldset>
          <fieldset>
            <legend>Date logged</legend>
            <div className="dp-dates">
              <label>From<input type="date" value={filters.dateFrom} onChange={(e) => updateFilter('dateFrom', e.target.value)} /></label>
              <label>To<input type="date" value={filters.dateTo} onChange={(e) => updateFilter('dateTo', e.target.value)} /></label>
            </div>
          </fieldset>
          <div className="dp-filters-foot">
            <span>Filters apply as you change them.</span>
            <button type="button" className="dp-link" onClick={() => setFilters((f) => ({ ...EMPTY_FILTERS, search: f.search }))}>
              Clear all filters
            </button>
          </div>
        </section>
      )}

      <p className="dp-count" aria-live="polite">
        {!loading && !loadError && `Showing ${visible.length} of ${donations.length} donations`}
      </p>

      <div className="dp-table-head" aria-hidden="true">
        <span>Item</span><span>Category</span><span>Date logged</span><span>Quantity</span><span>Matching status</span><span />
      </div>

      <div className="dp-table" role="list">
        {loading && <div className="dp-empty">Loading donations…</div>}
        {loadError && <div className="dp-empty dp-error">{loadError}</div>}
        {!loading && !loadError && visible.length === 0 && (
          <div className="dp-empty">
            {donations.length
              ? 'No donations match your search or filters.'
              : 'No donations logged yet. Click “Log Donation” to add the first one.'}
          </div>
        )}
        {visible.map((d) => (
          <div className="dp-row" role="listitem" key={d.id}>
            <div>
              <span className="dp-name">{d.itemName}</span>
              {d.description && <span className="dp-sub">{d.description}</span>}
            </div>
            <div className="dp-center"><span className="dp-chip">{d.category}</span></div>
            <div className="dp-center dp-mlabel" data-label="Logged">
              {formatDonationDate(d.dateLogged)}
              <small>by {d.loggedByName}</small>
            </div>
            <div className="dp-center">Qty: {d.quantity}</div>
            <div className="dp-center">
              <span className={`dp-pill ${d.matched ? 'ok' : 'no'}`}>{d.matched ? 'Matched' : 'Not Matched'}</span>
            </div>
            <div className="dp-menu-wrap" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="dp-dots"
                aria-haspopup="true"
                aria-expanded={openMenuId === d.id}
                aria-label={`Actions for ${d.itemName}`}
                onClick={() => setOpenMenuId((id) => (id === d.id ? null : d.id))}
              >
                •••
              </button>
              {openMenuId === d.id && (
                <div className="dp-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); openEditForm(d); }}>Edit</button>
                  <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); void toggleMatched(d); }}>
                    {d.matched ? 'Mark as not matched' : 'Mark as matched'}
                  </button>
                  <button type="button" role="menuitem" className="danger" onClick={() => { setOpenMenuId(null); void remove(d); }}>
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <DonationFormModal
          editing={editing}
          loggedByName={editing ? editing.loggedByName : user?.displayName || user?.email || 'you'}
          onClose={() => setFormOpen(false)}
          onSaved={(message) => { setFormOpen(false); setToast({ message }); }}
          userId={user?.uid ?? ''}
        />
      )}

      {toast && (
        <div className="dp-toast" role="status">
          <span>{toast.message}</span>
          {toast.undo && (
            <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>
          )}
        </div>
      )}
    </main>
  );
}

/* ---------------- Log / Edit Donation pop-up ---------------- */

interface FormModalProps {
  editing: Donation | null;
  loggedByName: string;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function DonationFormModal({ editing, loggedByName, userId, onClose, onSaved }: FormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<DonationFormInput>(() => ({
    itemName: editing?.itemName ?? '',
    description: editing?.description ?? '',
    category: editing?.category ?? '',
    quantity: editing ? String(editing.quantity) : '',
    dateLogged: editing?.dateLogged ?? todayISO(),
  }));
  const [errors, setErrors] = useState<DonationFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // <dialog>.showModal() gives us the backdrop, focus trapping and Escape-to-close for free
  useEffect(() => {
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  }, []);

  const set = (key: keyof DonationFormInput) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = validateDonation(values);
    setErrors(result.errors);
    if (!result.ok) {
      const first = Object.keys(result.errors)[0];
      if (first) document.getElementById(`dp-${first}`)?.focus();
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      if (editing) {
        await updateDoc(doc(db, DONATIONS, editing.id), { ...result.values });
        onSaved('Changes saved.');
      } else {
        await addDoc(collection(db, DONATIONS), {
          ...result.values,
          loggedBy: userId,
          loggedByName,
          matched: false,
          matchedBy: null,
          createdAt: serverTimestamp(),
        });
        onSaved(`Logged ${result.values.quantity} × ${result.values.itemName}.`);
      }
    } catch (err) {
      console.error(err);
      setSaveError('Couldn’t save. Check your connection and try again.');
      setSaving(false);
    }
  }

  const fieldProps = (key: keyof DonationFormInput) => ({
    id: `dp-${key}`,
    name: key,
    value: values[key],
    onChange: set(key),
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `dp-${key}-err` : undefined,
  });
  const err = (key: keyof DonationFormInput) =>
    errors[key] ? <div className="dp-err" id={`dp-${key}-err`}>{errors[key]}</div> : null;

  return (
    <dialog
      ref={dialogRef}
      className="dp-dialog"
      aria-labelledby="dp-dlg-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current?.close(); }}
    >
      <form className="dp-dlg" onSubmit={handleSubmit} noValidate>
        <button type="button" className="dp-x" aria-label="Close" onClick={() => dialogRef.current?.close()}>
          <CloseIcon />
        </button>
        <h2 id="dp-dlg-title">{editing ? 'Edit Donation' : 'Log Donation'}</h2>
        <p className="dp-who">Logged by {loggedByName}</p>

        <div className="dp-field">
          <label htmlFor="dp-itemName">Item name</label>
          <input {...fieldProps('itemName')} autoComplete="off" autoFocus />
          {err('itemName')}
        </div>
        <div className="dp-field">
          <label htmlFor="dp-description">Description <span className="dp-opt">(optional)</span></label>
          <input {...fieldProps('description')} placeholder="e.g. Navy, size 8 youth" />
          {err('description')}
        </div>
        <div className="dp-field">
          <label htmlFor="dp-category">Category</label>
          <select {...fieldProps('category')}>
            <option value="">Select one</option>
            {DONATION_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          {err('category')}
        </div>
        <div className="dp-row2">
          <div className="dp-field">
            <label htmlFor="dp-dateLogged">Date</label>
            <input {...fieldProps('dateLogged')} type="date" max={todayISO()} />
            {err('dateLogged')}
          </div>
          <div className="dp-field">
            <label htmlFor="dp-quantity">Quantity</label>
            <input {...fieldProps('quantity')} type="number" min={1} step={1} inputMode="numeric" />
            {err('quantity')}
          </div>
        </div>

        {saveError && <div className="dp-err dp-save-err">{saveError}</div>}
        <div className="dp-actions">
          <button type="submit" className="dp-btn dp-btn-dark" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Log Donation'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/* ---------------- icons ---------------- */

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
  </svg>
);
const FilterIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M4 7h16M7 12h10M10 17h4" />
  </svg>
);
const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const CloseIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M5 5l14 14M19 5 5 19" />
  </svg>
);