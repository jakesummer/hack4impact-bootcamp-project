import { db } from "../firebase/firebase";
import {
  doc,
  getDocs,
  updateDoc,
  query,
  where,
  collection,
  getDoc,
} from "firebase/firestore";
import { useState, useEffect, useRef } from "react";
import useAuth from "../hooks/useAuth.tsx";
import "../App.css";
import type { UserData, Wish } from "../types.ts";
import LabeledInput from "../components/LabeledInput.tsx";
import { Link, useParams } from "react-router";

type Params = {
  participantId?: string;
};

export default function ParticipantDashboard() {
  // used to store the current array of wishes
  const [wishes, setWishes] = useState<Wish[]>();
  // const [username, setUsername] = useState<string>();
  const [wishlistId, setWishlistId] = useState<string>();
  const [editingWishIndex, setEditingWishIndex] = useState<number | null>(null);
  const [fetchedData, setFetchedData] = useState<UserData | null>(null);
  const { participantId } = useParams<Params>();
  const { currentUser, userData } = useAuth();

  useEffect(() => {
    if (!participantId) return;

    let active = true;

    const getData = async () => {
      try {
        const snapshot = await getDoc(doc(db, "users", participantId));
        if (active) {
          setFetchedData({
            ...snapshot.data(),
            uid: participantId,
          } as UserData);
        }
      } catch (e) {
        if (active) console.error(e);
      }
    };

    getData();
    return () => {
      active = false;
    };
  }, [participantId]);

  const participantData = participantId ? fetchedData : userData;
  const uid = participantData?.uid;

  // used for popups
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogRefEdit = useRef<HTMLDialogElement>(null);

  /* 
    tracks the wishname, for example: the program adds a new wish, and that becomes
    the new wish, or when the program is creating the html to view lets say the
    third wish, wishname is that third wish
    */
  const [wishName, setWishName] = useState<string>("");
  // flip is a dependency of useEffect, so when it's flipped, the wishlist is rerendered
  const [flip, setFlip] = useState<boolean>(true);

  /* 
    for popups, openModal opens the popup, closeModal closes it, 
    openModelEdit and closeModelEdit are a second popup for editing wishes. They're 
    very similar, but there are a few important changes 
    (like calling editWish instead of addWish) which requires another popup.
    */
  const openModal = () => {
    setWishName("");
    dialogRef.current?.showModal();
  };

  const closeModal = () => {
    dialogRef.current?.close();
  };

  const openModalEdit = () => {
    dialogRefEdit.current?.showModal();
  };

  const closeModalEdit = () => {
    dialogRefEdit.current?.close();
  };

  // updating wishes
  const addWish = async () => {
    if (!wishlistId || !wishName.trim()) return;

    const user = doc(db, "wishlists", wishlistId);
    const newWish: Wish = {
      itemName: wishName,
      matched: false,
      matchedDonationId: "",
    };
    const updatedWishlist = [...(wishes ?? []), newWish];
    await updateDoc(user, {
      items: updatedWishlist,
      participantId: uid,
    });
    setFlip(!flip);
    closeModal();
  };

  const deleteWish = async (index: number) => {
    if (!wishes || !wishlistId) return;

    const user = doc(db, "wishlists", wishlistId);
    const updatedWishlist = wishes.filter((_, i) => i !== index);
    await updateDoc(user, {
      items: updatedWishlist,
      participantId: uid,
    });
    setFlip(!flip);
  };

  const editWish = async (index: number, newName: string) => {
    if (!wishes || !wishlistId || !wishName.trim()) return;

    const user = doc(db, "wishlists", wishlistId);
    const updatedWishlist: Wish[] = wishes.map((wish, i) =>
      i === index ? { ...wish, itemName: newName } : wish,
    );
    await updateDoc(user, {
      items: updatedWishlist,
      participantId: uid,
    });
    setFlip(!flip);
    closeModalEdit();
  };

  // renders the wishes
  useEffect(() => {
    async function getData() {
      if (!uid) return;

      const q = query(
        collection(db, "wishlists"),
        where("participantId", "==", uid),
      );
      const querySnapshot = await getDocs(q);
      const wishlist = querySnapshot.docs[0];
      if (!wishlist) return;
      const data = wishlist.data().items;
      setWishes(data);
      setWishlistId(wishlist.id);
    }

    getData();
  }, [currentUser, uid, flip]);

  return (
    <div>
      <div className="bg-cream-light min-h-screen px-20 py-8">
        {userData?.accountType !== "participant" && (
          <Link
            className="inline-block mb-1 text-sm text-green-medium underline hover:text-green-light"
            to="/wishlist"
          >
            {"← Back to all wishlists"}
          </Link>
        )}
        {participantData && (
          <>
            <div className="flex flex-wrap justify-between">
              <h1 className="participantTitle text-2xl text-green-medium">
                {participantData?.name}'s Wishlist
              </h1>
              <button
                className="bg-green-light px-5 py-2.5 rounded-sm text-white text-sm"
                type="button"
                onClick={openModal}
              >
                + Add to Wishlist
              </button>
            </div>
            <dialog
              ref={dialogRef}
              className="m-auto p-8 rounded-md bg-white shadow-xl"
            >
              <div className="flex flex-col gap-6">
                <div>
                  <button
                    className="flex w-full justify-end"
                    type="button"
                    onClick={closeModal}
                  >
                    X
                  </button>
                  <p className="text-center text-xl">Add to Wishlist</p>
                </div>
                <div>
                  <LabeledInput
                    labelText="Item Name"
                    inputName="wishName"
                    required={true}
                    value={wishName}
                    onChange={(e) => {
                      setWishName(e.target.value);
                    }}
                  ></LabeledInput>
                </div>
                <button
                  className="bg-green-medium px-5 py-2.5 rounded-sm text-white text-sm"
                  type="button"
                  onClick={() => {
                    addWish();
                  }}
                >
                  Add to Wishlist
                </button>
              </div>
            </dialog>
            <dialog
              ref={dialogRefEdit}
              className="m-auto p-8 rounded-md bg-white shadow-xl"
            >
              <div className="flex flex-col gap-6">
                <div>
                  <button
                    className="flex w-full justify-end"
                    type="button"
                    onClick={closeModalEdit}
                  >
                    X
                  </button>
                  <p className="text-center text-xl">Edit wish</p>
                </div>
                <div>
                  <LabeledInput
                    labelText="Item Name"
                    inputName="wishName"
                    required={true}
                    value={wishName}
                    onChange={(e) => {
                      setWishName(e.target.value);
                    }}
                  ></LabeledInput>
                </div>
                <button
                  className="bg-green-medium px-5 py-2.5 rounded-sm text-white text-sm"
                  type="button"
                  onClick={() => {
                    if (editingWishIndex === null) return;
                    editWish(editingWishIndex, wishName);
                  }}
                >
                  Edit Wish
                </button>
              </div>
            </dialog>
            <div className="flex flex-col gap-6 py-8">
              {wishes?.map((wish, index) => (
                <div
                  key={index}
                  className="outline outline-black rounded-sm p-6 shadow-lg flex"
                >
                  <p className="px-5">{wish.itemName}</p>
                  <p
                    className={`flex ml-auto px-2 py-1 rounded-3xl text-sm border-2 border-solid 
                  ${wish.matched ? "text-green-medium bg-green-verylight border-green-medium" : "text-red-medium bg-red-light border-red-medium"}`}
                  >
                    {wish.matched ? "Matched" : "Unmatched"}
                  </p>
                  <button
                    className="flex justify-end px-4"
                    type="button"
                    onClick={() => {
                      setEditingWishIndex(index);
                      setWishName(wish.itemName ?? "");
                      openModalEdit();
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="flex justify-end"
                    type="button"
                    onClick={() => {
                      deleteWish(index);
                    }}
                  >
                    X
                  </button>
                </div>
              ))}
              {wishes?.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-16 text-center">
                  <p className="text-xl text-green-medium">No wishes yet</p>
                  <p className="text-sm text-gray-600">
                    Click "+ Add to Wishlist" to add the first item.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
