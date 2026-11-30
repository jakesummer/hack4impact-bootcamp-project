import { db } from "../firebase/firebase";
import {
  doc,
  getDocs,
  updateDoc,
  query,
  orderBy,
  collection,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { useState, useEffect } from "react";
import { Link } from "react-router";
import useAuth from "../hooks/useAuth.tsx";
import "../App.css";
import type { EventData } from "../types.ts";

/* Page Elements */

// date
const formatDateWithOrdinal = (event: EventData) => {
  const date = event.date.toDate();
  const month = date.toLocaleDateString("en-US", { month: "short" });
  const day = date.getDate();
  // 11th, 12th, 13th are the weird ones, everything else follows last digit
  const suffixes = ["th", "st", "nd", "rd"];
  const v = day % 100;
  const suffix = suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0];
  return `${month} ${day}${suffix}`;
};

// location: linking the location to a map search
const mapsLink = (location: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

// gray box when an event has no image yet
function EventImage({ event, className }: { event: EventData; className: string }) {
  return (
    <div className={`bg-gray-300 overflow-hidden ${className}`}>
      {event.imageUrl && (
        <img
          src={event.imageUrl}
          alt=""
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
}

export default function Events() {
  // every event in the events collection, sorted by date
  const [events, setEvents] = useState<EventData[]>([]);
  const { userData } = useAuth();
  const uid = userData?.uid;

  // load the events once when the page opens
  useEffect(() => {
    let active = true;

    const getEvents = async () => {
      try {
        const q = query(collection(db, "events"), orderBy("date"));
        const snapshot = await getDocs(q);
        if (!active) return;
        setEvents(
          snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as EventData),
        );
      } catch (e) {
        if (active) console.error(e);
      }
    };

    getEvents();
    return () => {
      active = false;
    };
  }, []);

  /*
    signing up and cancelling just add/remove the user's uid from the event's
    participantIds array. arrayUnion/arrayRemove do this on the server so we
    never overwrite someone else's signup. We also update local state so the
    card moves between sections right away without refetching everything.
  */
  const signUp = async (eventId: string) => {
    if (!uid) return;

    await updateDoc(doc(db, "events", eventId), {
      participantIds: arrayUnion(uid),
    });
    setEvents((prev) =>
      prev.map((e) =>
        e.id === eventId
          ? { ...e, participantIds: [...(e.participantIds ?? []), uid] }
          : e,
      ),
    );
  };

  const cancelEvent = async (eventId: string) => {
    if (!uid) return;

    await updateDoc(doc(db, "events", eventId), {
      participantIds: arrayRemove(uid),
    });
    setEvents((prev) =>
      prev.map((e) =>
        e.id === eventId
          ? {
              ...e,
              participantIds: (e.participantIds ?? []).filter((p) => p !== uid),
            }
          : e,
      ),
    );
  };

  // My Events = events this user is signed up for, All Events = everything else
  const myEvents = events.filter((e) => uid && e.participantIds?.includes(uid));
  const otherEvents = events.filter(
    (e) => !uid || !e.participantIds?.includes(uid),
  );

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
        </nav>
        <Link to="/profile">Profile</Link>
      </div>

      <div className="bg-cream-light min-h-screen">
        <div className="px-20 py-8 flex flex-col gap-10">
          <div>
            <h1 className="text-4xl">Events</h1>
            <p>Sign up for donation drive shifts here</p>
          </div>

          <section>
            <h2 className="text-2xl mb-4">My Events</h2>
            {myEvents.length === 0 ? (
              <p>You haven't signed up for any events yet. Pick one below.</p>
            ) : (
              <div className="flex flex-col gap-6">
                {myEvents.map((event) => (
                  <div
                    key={event.id}
                    className="outline outline-black rounded-sm p-6 shadow-lg bg-white flex gap-10"
                  >
                    <EventImage event={event} className="w-40 h-32 shrink-0" />
                    <div className="flex flex-col flex-1 justify-between">
                      <div>
                        <p className="text-2xl">{event.title}</p>
                        <p>
                          {formatDateWithOrdinal(event)}, {event.startTime}-
                          {event.endTime}
                        </p>
                        <a
                          className="text-sm underline"
                          href={mapsLink(event.location)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {event.location}
                        </a>
                      </div>
                      <button
                        className="self-end outline outline-black rounded-sm px-3 py-1.5 text-sm"
                        type="button"
                        onClick={() => {
                          cancelEvent(event.id);
                        }}
                      >
                        Cancel event
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-2xl mb-4">All Events</h2>
            {otherEvents.length === 0 ? (
              <p>No other events right now. Check back soon.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {otherEvents.map((event) => (
                  <div
                    key={event.id}
                    className="outline outline-black rounded-xl overflow-hidden bg-white flex flex-col"
                  >
                    <EventImage
                      event={event}
                      className="h-44 border-b border-black"
                    />
                    <div className="p-3 flex flex-col gap-1">
                      <div className="flex justify-between items-baseline">
                        <p className="text-lg">{event.title}</p>
<<<<<<< HEAD
                        <p className="text-sm">{formatShortDate(event)}</p>
=======
                        <p className="text-sm">{formatDateWithOrdinal(event)}</p>
>>>>>>> main
                      </div>
                      <div className="flex justify-between items-end">
                        <div className="text-sm">
                          <p>
                            {event.startTime} - {event.endTime}
                          </p>
                          <p>{event.location}</p>
                        </div>
                        <button
                          className="bg-green-light px-5 py-2 rounded-sm text-white text-sm"
                          type="button"
                          onClick={() => {
                            signUp(event.id);
                          }}
                        >
                          Sign Up
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

