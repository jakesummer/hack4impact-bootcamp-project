import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "../firebase/firebase";
import type { UserData } from "../types";

export default function ManageVolunteersPage() {
  const [volunteers, setVolunteers] = useState<UserData[] | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [promotionError, setPromotionError] = useState("");

  useEffect(() => {
    const volunteerQuery = query(
      collection(db, "users"),
      where("accountType", "==", "volunteer"),
    );

    return onSnapshot(
      volunteerQuery,
      (snapshot) => {
        const list = snapshot.docs.map((record) => ({
          ...(record.data() as UserData),
          uid: record.id,
        }));
        list.sort((a, b) => (a.name || a.uid).localeCompare(b.name || b.uid));
        setVolunteers(list);
        setLoadError("");
      },
      () => setLoadError("Could not load volunteers."),
    );
  }, []);

  async function makeAdmin(volunteer: UserData) {
    const name = volunteer.name || volunteer.uid;
    if (pendingId || !window.confirm(`Make ${name} an admin?`)) return;

    setPendingId(volunteer.uid);
    setPromotionError("");

    try {
      const volunteerRef = doc(db, "users", volunteer.uid);
      const promoted = await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(volunteerRef);
        if (snapshot.data()?.accountType !== "volunteer") return false;

        transaction.update(volunteerRef, { accountType: "admin" });
        return true;
      });

      if (!promoted) {
        setPromotionError("This account is no longer a volunteer.");
      }
    } catch (error) {
      console.error(error);
      setPromotionError("Could not make this volunteer an admin.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className="flex-1 bg-cream-light px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 className="font-cinzel text-3xl text-green-medium">
          Manage Volunteers
        </h1>
        {loadError && <p className="text-red-dark">{loadError}</p>}
        {promotionError && <p className="text-red-dark">{promotionError}</p>}
        {!volunteers && !loadError && <p>Loading volunteers…</p>}
        {volunteers?.length === 0 && <p>No volunteer accounts found.</p>}
        {volunteers && volunteers.length > 0 && (
          <ul className="divide-y divide-cream-dark rounded border border-cream-dark bg-white">
            {volunteers.map((volunteer) => (
              <li
                key={volunteer.uid}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <span className="wrap-break-word">
                  {volunteer.name || volunteer.uid}
                </span>
                <button
                  type="button"
                  className="rounded bg-green-medium px-4 py-2 text-sm text-white disabled:opacity-50"
                  disabled={pendingId !== null}
                  onClick={() => void makeAdmin(volunteer)}
                >
                  {pendingId === volunteer.uid ? "Saving…" : "Make Admin"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
