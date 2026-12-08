import { db } from "../firebase/firebase.ts";
import {
  doc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  collection,
  writeBatch,
} from "firebase/firestore";
import { useState, useEffect } from "react";
import "../App.css";
import PageLayout from "../components/PageLayout.tsx";
import type { Wishlist, Wish, Donation } from "../types.ts";

export default function MatchingPage() {
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [chosenWish, setChosenWish] = useState<Wish>();
  const [chosenDonation, setChosenDonation] = useState<Donation>();
  const [flip, setFlip] = useState<boolean>(true);

  const match = async (
    donation: Donation | undefined,
    wish: Wish | undefined,
  ) => {
    if (!donation || !wish || !wish.matchedDonationId) return;
    const q = query(
      collection(db, "donations"),
      where("matched", "==", false),
      where("itemName", "==", donation?.itemName),
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return; // Maybe Delete
    const batch = writeBatch(db);
    snapshot.docs.forEach((docSnap) => {
      batch.update(docSnap.ref, {
        matched: true,
      });
    });
    await batch.commit();

    const wishlistRef = doc(db, "wishlists", wish.matchedDonationId);
    const wishlistSnap = await getDoc(wishlistRef);

    if (!wishlistSnap.exists()) return; // maybe Delete

    const wishlist = wishlistSnap.data() as Wishlist;
    const items = wishlist.items ?? [];

    const updatedItems = items.map((item) => {
      if (
        item.itemName === wish.itemName &&
        !item.matched &&
        item.matchedDonationId === ""
      ) {
        return {
          ...item,
          matched: true,
          matchedDonationId: donation?.donorId,
        };
      }
      return item;
    });

    await updateDoc(wishlistRef, {
      items: updatedItems,
    });
    setChosenDonation(undefined);
    setChosenWish(undefined);
    setFlip(!flip);
  };

  useEffect(() => {
    async function getData() {
      const donationsQuery = query(
        collection(db, "donations"),
        where("matched", "==", false),
      );

      const [donationsSnap, wishlistsSnap] = await Promise.all([
        getDocs(donationsQuery),
        getDocs(collection(db, "wishlists")),
      ]);

      const unmatchedDonations: Donation[] = donationsSnap.docs.map((doc) => ({
        ...(doc.data() as Donation),
        donorId: doc.id,
      }));

      const unmatchedWishes: Wish[] = wishlistsSnap.docs.flatMap((doc) => {
        const wishlist = doc.data() as Wishlist;
        return (wishlist.items ?? [])
          .filter((wish) => !wish.matched)
          .map((wish) => ({ ...wish, matchedDonationId: doc.id }));
      });

      setWishes(unmatchedWishes);
      setDonations(unmatchedDonations);
    }

    getData();
  }, [flip]);

  return (
    <PageLayout
      title="Matching"
      description="Match a donation with a wish from a family in need."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 py-6 items-start">
        
        <div className="flex flex-col gap-3 bg-black/5 p-4 rounded-xl">
          <h2 className="text-lg font-semibold border-b border-black/10 pb-2">
            Donations ({donations.length})
          </h2>
          {donations.map((donation, index) => {
            const isSelected = chosenDonation?.donorId === donation.donorId;
            return (
              <div
                key={donation.donorId ?? index}
                className={`flex items-center justify-between bg-green-medium text-white p-3 rounded-lg transition-all ${
                  isSelected ? "ring-4 ring-red-dark" : ""
                }`}
              >
                <span className="font-medium truncate pr-2">
                  {donation.itemName}
                </span>
                <button
                  className="bg-green-light hover:opacity-90 text-white px-4 py-1.5 rounded-md text-sm font-medium shrink-0"
                  onClick={() => setChosenDonation(donation)}
                >
                  {isSelected ? "Selected" : "Select"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="sticky top-6 flex flex-col items-center gap-4 bg-black/5 p-6 rounded-xl border border-black/10">
          <h2 className="text-lg font-semibold">Current Pair</h2>

          <div className="w-full flex flex-col gap-3">
            {/* Selected Donation Slot */}
            <div className="w-full bg-red-dark text-white rounded-lg p-3 min-h-[52px] flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider opacity-75">
                Donation:
              </span>
              <span className="font-semibold">
                {chosenDonation?.itemName || "None selected"}
              </span>
            </div>

            <div className="w-full bg-red-dark text-white rounded-lg p-3 min-h-[52px] flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider opacity-75">
                Wish:
              </span>
              <span className="font-semibold">
                {chosenWish?.itemName || "None selected"}
              </span>
            </div>
          </div>

          <button
            disabled={!chosenDonation || !chosenWish}
            className="w-full bg-green-medium disabled:opacity-40 text-white font-semibold rounded-lg py-3 px-6 mt-2 transition-opacity"
            onClick={() => match(chosenDonation, chosenWish)}
          >
            Match!
          </button>
        </div>

        <div className="flex flex-col gap-3 bg-black/5 p-4 rounded-xl">
          <h2 className="text-lg font-semibold border-b border-black/10 pb-2">
            Wishes ({wishes.length})
          </h2>
          {wishes.map((wish, index) => {
            const isSelected =
              chosenWish?.matchedDonationId === wish.matchedDonationId &&
              chosenWish?.itemName === wish.itemName;
            return (
              <div
                key={index}
                className={`flex items-center justify-between bg-green-medium text-white p-3 rounded-lg transition-all ${
                  isSelected ? "ring-4 ring-red-dark" : ""
                }`}
              >
                <span className="font-medium truncate pr-2">
                  {wish.itemName}
                </span>
                <button
                  className="bg-green-light hover:opacity-90 text-white px-4 py-1.5 rounded-md text-sm font-medium shrink-0"
                  onClick={() => setChosenWish(wish)}
                >
                  {isSelected ? "Selected" : "Select"}
                </button>
              </div>
            );
          })}
        </div>

      </div>
    </PageLayout>
  );
}
