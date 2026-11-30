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
    <div>
      <div>
        <div className="w-full bg-green-medium text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <p className="font-cinzel text-lg">Winter Wishlist Assoc.</p>
        </div>
        <div className="bg-cream-light min-h-screen">
          <div className="px-20 py-5 flex-col flex-wrap justify-between">
            <h1 className="participantTitle text-2xl text-green-medium">
              Matching
            </h1>
            <p className="text-sm">
              Match a donation with a wish from a family in need.
            </p>
          </div>
          <div className="flex justify-between px-10">
            <div className="flex flex-col gap-6 p-8">
              <p>Donations</p>
              {donations.map((donation, index) => (
                <div
                  className="w-full bg-green-medium text-white gap-6 p-3 rounded-lg"
                  key={index}
                >
                  <p>{donation.itemName}</p>
                  <button
                    className="w-full bg-green-light text-white rounded-lg"
                    onClick={() => setChosenDonation(donation)}
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-4">
              <p className="bg-red-dark text-white rounded-lg p-4">
                {chosenDonation?.itemName}
              </p>
              <button
                className="bg-green-medium text-white rounded-lg p-6"
                onClick={() => match(chosenDonation, chosenWish)}
              >
                Match!
              </button>
              <p className="bg-red-dark text-white rounded-lg p-4">
                {chosenWish?.itemName}
              </p>
            </div>
            <div className="flex flex-col gap-6 p-8">
              <p className="text-size-xl">Wishes</p>
              {wishes.map((wish, index) => (
                <div
                  className="w-full bg-green-medium text-white gap-6 p-3 rounded-lg"
                  key={index}
                >
                  <p>{wish.itemName}</p>
                  <button
                    className="w-full bg-green-light text-white rounded-lg"
                    onClick={() => setChosenWish(wish)}
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
