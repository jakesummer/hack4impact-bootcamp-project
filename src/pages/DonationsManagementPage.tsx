import { db } from "../firebase/firebase";
import {
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  collection,
  serverTimestamp,
} from "firebase/firestore";
import { useState, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import "../App.css";
import type { Donation, DonationCategory } from "../types.ts";
import LabeledInput from "../components/LabeledInput.tsx";

const CATEGORIES: DonationCategory[] = ["Toys", "Clothes", "Activity", "Other"];
const STATUSES = ["All", "Matched", "Not Matched"] as const;
type StatusFilter = (typeof STATUSES)[number];

const rowGrid = "grid grid-cols-[2.2fr_1fr_1fr_1fr_1.3fr_3rem] items-center";

const formatLoggedDate = (donation: Donation) => {
  const date = donation.dateLogged.toDate();
  const month = date.toLocaleDateString("en-US", { month: "short" });
  const day = date.getDate();
  // 11th, 12th, 13th are the weird ones, everything else follows last digit
  const suffixes = ["th", "st", "nd", "rd"];
  const v = day % 100;
  const suffix = suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0];
  // "May" is already short enough that it doesn't get a period
  return `${month}${month === "May" ? "" : "."} ${day}${suffix}`;
};

// the little rounded tags used for category and matching status
function Pill({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`px-3 py-0.5 rounded-3xl text-sm border-2 border-solid ${className}`}
    >
      {children}
    </span>
  );
}

export default function DonationsManagementPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  // flip is a dependency of useEffect, so when it's flipped, the table reloads
  const [flip, setFlip] = useState<boolean>(true);

  // search + filter state
  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<
    DonationCategory | "All"
  >("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  // which row's "..." menu is open (only one at a time)
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  /*
    "Log Donation" and "Edit Donation" share one popup since the fields are the
    same. editingId is the difference: null means we're adding a new
    donation, otherwise we're editing that donation. Quantity is a string
    here because that's what the input gives us, we convert on save.
  */
  const logDialogRef = useRef<HTMLDialogElement>(null);
  const filterDialogRef = useRef<HTMLDialogElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState<string>("");
  const [formDescription, setFormDescription] = useState<string>("");
  const [formCategory, setFormCategory] = useState<DonationCategory>("Toys");
  const [formQuantity, setFormQuantity] = useState<string>("1");

  // loads the donations, newest first
  useEffect(() => {
    async function getData() {
      const q = query(
        collection(db, "donations"),
        orderBy("dateLogged", "desc"),
      );
      const querySnapshot = await getDocs(q);
      setDonations(
        querySnapshot.docs.map(
          (d) => ({ ...d.data(), donorId: d.id }) as Donation,
        ),
      );
    }

    getData();
  }, [flip]);

  // popups
  const openLogModal = () => {
    setEditingId(null);
    setFormName("");
    setFormDescription("");
    setFormCategory("Toys");
    setFormQuantity("1");
    logDialogRef.current?.showModal();
  };

  const openEditModal = (donation: Donation) => {
    setEditingId(donation.donorId);
    setFormName(donation.itemName);
    setFormDescription(donation.description ?? "");
    setFormCategory(donation.category);
    setFormQuantity(String(donation.quantity));
    setMenuOpenId(null);
    logDialogRef.current?.showModal();
  };

  const closeLogModal = () => {
    logDialogRef.current?.close();
  };

  // updating donations
  const saveDonation = async () => {
    const quantity = Number(formQuantity);
    if (!formName.trim() || !Number.isInteger(quantity) || quantity < 1) return;

    const fields = {
      itemName: formName.trim(),
      description: formDescription.trim(),
      category: formCategory,
      quantity,
    };

    if (editingId) {
      await updateDoc(doc(db, "donations", editingId), fields);
    } else {
      // new donations start out unmatched, the matching page handles the rest
      await addDoc(collection(db, "donations"), {
        ...fields,
        matched: false,
        dateLogged: serverTimestamp(),
      });
    }
    setFlip(!flip);
    closeLogModal();
  };

  const deleteDonation = async (id: string) => {
    setMenuOpenId(null);
    if (!window.confirm("Delete this donation?")) return;

    await deleteDoc(doc(db, "donations", id));
    setFlip(!flip);
  };

  // search checks the name and the description, filters narrow it further
  const visibleDonations = donations.filter((d) => {
    const text = `${d.itemName} ${d.description ?? ""}`.toLowerCase();
    return (
      text.includes(search.trim().toLowerCase()) &&
      (categoryFilter === "All" || d.category === categoryFilter) &&
      (statusFilter === "All" || (statusFilter === "Matched") === d.matched)
    );
  });

  return (
    <div>
      <div className="w-full bg-green-medium text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <p className="font-cinzel text-lg">Winter Wishlist Assoc.</p>
        {/* swap these paths if your routes are named differently */}
        <nav className="flex flex-wrap gap-10">
          <Link to="/">Home</Link>
          <Link to="/donations">Donations</Link>
          <Link to="/events">Events</Link>
          <Link to="/wishlists">Wishlists</Link>
          <Link to="/matching">Matching</Link>
        </nav>
        <Link to="/profile">Profile</Link>
      </div>

      {/* clicking anywhere outside an open "..." menu closes it */}
      {menuOpenId && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => {
            setMenuOpenId(null);
          }}
        />
      )}

      <div className="bg-cream-light min-h-screen">
        <div className="px-20 py-8 flex flex-col gap-8">
          <div>
            <h1 className="font-cinzel text-4xl text-green-medium">Donation</h1>
            <p className="font-serif">All donations received get logged here</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 max-w-xl">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="16.5" y1="16.5" x2="21" y2="21" />
              </svg>
              <input
                className="w-full border border-gray-400 rounded-md bg-white pl-10 pr-3 py-2.5 text-sm"
                type="text"
                aria-label="Search all donations"
                placeholder="Search all donations"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
              />
            </div>
            <button
              className="flex items-center gap-2 border border-gray-400 rounded-md bg-white px-4 py-2.5 text-sm"
              type="button"
              onClick={() => {
                filterDialogRef.current?.showModal();
              }}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="6" y1="12" x2="18" y2="12" />
                <line x1="10" y1="18" x2="14" y2="18" />
              </svg>
              Filter
            </button>
            <button
              className="ml-auto bg-green-light px-5 py-2.5 rounded-sm text-white text-sm"
              type="button"
              onClick={openLogModal}
            >
              + Log Donation
            </button>
          </div>

          <div>
            <div className={`${rowGrid} px-6 pb-3 font-serif text-center`}>
              <p className="text-left">Item</p>
              <p>Category</p>
              <p>Date logged</p>
              <p>Quantity</p>
              <p>Matching status</p>
              <span />
            </div>

            {visibleDonations.length === 0 ? (
              <p className="border border-gray-400 rounded-3xl bg-white px-6 py-8 text-center">
                {donations.length === 0
                  ? "No donations logged yet. Use Log Donation to add the first one."
                  : "No donations match your search or filters."}
              </p>
            ) : (
              // no overflow-hidden here or the "..." menu on the last row gets cut off
              <div className="border border-gray-400 rounded-3xl bg-white">
                {visibleDonations.map((donation) => (
                  <div
                    key={donation.donorId}
                    className={`${rowGrid} px-6 py-3 border-b border-gray-400 last:border-b-0`}
                  >
                    <div>
                      <p className="font-serif text-lg">{donation.itemName}</p>
                      <p className="text-sm text-gray-600">
                        {donation.description}
                      </p>
                    </div>
                    <div className="flex justify-center">
                      <Pill className="text-[#7a5a47] bg-[#e8d9cb] border-[#7a5a47]">
                        {donation.category}
                      </Pill>
                    </div>
                    <p className="text-center font-serif">
                      {formatLoggedDate(donation)}
                    </p>
                    <p className="text-center font-serif">
                      Qty: {donation.quantity}
                    </p>
                    <div className="flex justify-center">
                      <Pill
                        className={
                          donation.matched
                            ? "text-green-medium bg-green-verylight border-green-medium"
                            : "text-red-medium bg-red-light border-red-medium"
                        }
                      >
                        {donation.matched ? "Matched" : "Not Matched"}
                      </Pill>
                    </div>
                    <div className="relative flex justify-end">
                      <button
                        type="button"
                        aria-label="More actions"
                        className="px-2"
                        onClick={() => {
                          setMenuOpenId(
                            menuOpenId === donation.donorId ? null : donation.donorId,
                          );
                        }}
                      >
                        •••
                      </button>
                      {menuOpenId === donation.donorId && (
                        <div className="absolute right-0 top-full z-20 flex flex-col bg-white outline outline-black rounded-sm shadow-lg text-sm">
                          <button
                            className="px-4 py-2 text-left"
                            type="button"
                            onClick={() => {
                              openEditModal(donation);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="px-4 py-2 text-left text-red-medium"
                            type="button"
                            onClick={() => {
                              deleteDonation(donation.donorId);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <dialog
        ref={logDialogRef}
        className="m-auto p-8 rounded-md bg-white shadow-xl"
      >
        <div className="flex flex-col gap-6">
          <div>
            <button
              className="flex w-full justify-end"
              type="button"
              onClick={closeLogModal}
            >
              X
            </button>
            <p className="text-center text-xl">
              {editingId ? "Edit Donation" : "Log Donation"}
            </p>
          </div>
          <LabeledInput
            labelText="Item Name"
            inputName="itemName"
            required={true}
            value={formName}
            onChange={(e) => {
              setFormName(e.target.value);
            }}
          ></LabeledInput>
          <LabeledInput
            labelText="Description"
            inputName="description"
            required={false}
            value={formDescription}
            onChange={(e) => {
              setFormDescription(e.target.value);
            }}
          ></LabeledInput>
          <label className="flex flex-col gap-1 text-sm">
            Category
            <select
              className="border border-gray-400 rounded-sm px-3 py-2"
              value={formCategory}
              onChange={(e) => {
                setFormCategory(e.target.value as DonationCategory);
              }}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Quantity
            <input
              className="border border-gray-400 rounded-sm px-3 py-2"
              type="number"
              min={1}
              value={formQuantity}
              onChange={(e) => {
                setFormQuantity(e.target.value);
              }}
            />
          </label>
          <button
            className="bg-green-medium px-5 py-2.5 rounded-sm text-white text-sm"
            type="button"
            onClick={() => {
              saveDonation();
            }}
          >
            {editingId ? "Save Changes" : "Log Donation"}
          </button>
        </div>
      </dialog>

      <dialog
        ref={filterDialogRef}
        className="m-auto p-8 rounded-md bg-white shadow-xl"
      >
        <div className="flex flex-col gap-6">
          <div>
            <button
              className="flex w-full justify-end"
              type="button"
              onClick={() => {
                filterDialogRef.current?.close();
              }}
            >
              X
            </button>
            <p className="text-center text-xl">Filter Donations</p>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            Category
            <select
              className="border border-gray-400 rounded-sm px-3 py-2"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as DonationCategory | "All");
              }}
            >
              <option value="All">All</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Matching status
            <select
              className="border border-gray-400 rounded-sm px-3 py-2"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
              }}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-4">
            <button
              className="flex-1 outline outline-black rounded-sm px-5 py-2.5 text-sm"
              type="button"
              onClick={() => {
                setCategoryFilter("All");
                setStatusFilter("All");
              }}
            >
              Clear filters
            </button>
            <button
              className="flex-1 bg-green-medium px-5 py-2.5 rounded-sm text-white text-sm"
              type="button"
              onClick={() => {
                filterDialogRef.current?.close();
              }}
            >
              Done
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}