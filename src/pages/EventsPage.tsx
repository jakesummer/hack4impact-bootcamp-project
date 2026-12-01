import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import EventEditor from "../components/EventEditor";
import { db } from "../firebase/firebase";
import useAuth from "../hooks/useAuth";
import type { EventData } from "../types";

const eventButton =
  "rounded-md bg-green-light px-4 py-2 text-sm text-white hover:bg-green-dark disabled:opacity-50";
const dialogClass =
  "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] space-y-4 overflow-y-auto rounded-xl bg-cream-light p-6 text-grayscale-0 shadow-xl backdrop:bg-black/50";
const outlineButton =
  "rounded-md border border-grayscale-4 px-3 py-2 text-sm hover:bg-cream-light disabled:opacity-50";

export default function EventsPage() {
  const { currentUser, userData } = useAuth();
  const uid = currentUser?.uid;
  const isAdmin = userData?.uid === uid && userData?.accountType === "admin";
  const [events, setEvents] = useState<EventData[] | null>(null);
  const [signupNames, setSignupNames] = useState<Map<string, string> | null>(
    null,
  );
  const [loadError, setLoadError] = useState("");
  const [rosterError, setRosterError] = useState("");
  const [writeError, setWriteError] = useState("");
  const [pending, setPending] = useState(false);
  const [editor, setEditor] = useState<{ event?: EventData } | null>(null);
  const [rosterId, setRosterId] = useState<string | null>(null);
  const rosterRef = useRef<HTMLDialogElement>(null);
  const editorDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = rosterRef.current;
    if (rosterId && dialog && !dialog.open) dialog.showModal();
  }, [rosterId]);

  useEffect(() => {
    const dialog = editorDialogRef.current;
    if (editor && dialog && !dialog.open) dialog.showModal();
  }, [editor]);

  function openEditor(event?: EventData) {
    setWriteError("");
    setRosterId(null);
    setEditor({ event });
  }

  function closeRoster() {
    rosterRef.current?.close();
    setRosterId(null);
  }

  function closeEditor() {
    editorDialogRef.current?.close();
    setWriteError("");
    setEditor(null);
  }

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, "events"), orderBy("date")),
      (snapshot) => {
        setEvents(
          snapshot.docs.map(
            (record) => ({ ...record.data(), id: record.id }) as EventData,
          ),
        );
        setLoadError("");
      },
    );
  }, [uid]);

  useEffect(() => {
    if (!isAdmin || !rosterId) return;
    return onSnapshot(collection(db, "users"), (snapshot) => {
      setSignupNames(
        new Map(snapshot.docs.map((record) => [record.id, record.data().name])),
      );
      setRosterError("");
    });
  }, [isAdmin, rosterId]);

  async function write(action: () => Promise<unknown>, errorMessage: string) {
    if (pending) return false;
    setPending(true);
    setWriteError("");
    try {
      await action();
      return true;
    } catch (error) {
      console.error(error);
      setWriteError(errorMessage);
      return false;
    } finally {
      setPending(false);
    }
  }

  function changeSignup(eventId: string, add: boolean) {
    if (!uid) return Promise.resolve(false);
    return write(
      () =>
        updateDoc(doc(db, "events", eventId), {
          participantIds: add ? arrayUnion(uid) : arrayRemove(uid),
        }),
      "Your signup could not be updated.",
    );
  }

  const myEvents =
    events?.filter((event) => uid && event.participantIds?.includes(uid)) ?? [];
  const allEvents = isAdmin
    ? (events ?? [])
    : (events?.filter((event) => !myEvents.includes(event)) ?? []);
  const rosterEvent = events?.find((event) => event.id === rosterId);
  const assignedIds = rosterEvent?.participantIds ?? [];

  function eventCard(event: EventData) {
    const signedUp = uid !== undefined && event.participantIds?.includes(uid);
    return (
      <article
        key={event.id}
        className="overflow-hidden rounded-xl border border-grayscale-4 bg-white"
      >
        <div className="relative h-44 bg-grayscale-5">
          <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-3">
            <span className="rounded-md bg-cream-light px-2 py-1 text-sm">
              {event.participantIds?.length ?? 0} volunteers
            </span>
            {isAdmin && (
              <button
                type="button"
                className="rounded-md bg-cream-light px-2 py-1 text-sm hover:bg-cream-medium"
                disabled={pending}
                onClick={() => openEditor(event)}
              >
                Edit
              </button>
            )}
          </div>
        </div>
        <div className="space-y-2 p-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="wrap-break-word text-lg">{event.title}</h3>
            <p className="shrink-0 text-sm">
              {event.date.toDate().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
          <p className="text-sm">
            {event.startTime} – {event.endTime}
          </p>
          <a
            className="block wrap-break-word text-sm underline"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`}
            target="_blank"
            rel="noreferrer"
          >
            {event.location}
          </a>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <button
                type="button"
                className={outlineButton}
                disabled={pending}
                onClick={() => {
                  setSignupNames(null);
                  setRosterError("");
                  setRosterId(event.id);
                }}
              >
                View Signups
              </button>
            )}
            {uid && (
              <button
                type="button"
                className={eventButton}
                disabled={pending}
                onClick={() => void changeSignup(event.id, !signedUp)}
              >
                {signedUp ? "Cancel Signup" : "Sign Up"}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <>
      <main className="flex-1 bg-cream-light">
        <div className="mx-auto max-w-6xl space-y-8 px-10 py-8 sm:px-10">
          <div>
            <h1 className="font-cinzel text-4xl font-semibold text-green-medium">
              Events
            </h1>
            <p className="mt-2">Sign up for donation drive shifts here</p>
          </div>

          {loadError && (
            <p role="alert" className="text-red-dark">
              {loadError}
            </p>
          )}
          {!editor && writeError && (
            <p role="alert" className="text-red-dark">
              {writeError}
            </p>
          )}
          {!events && !loadError && <p role="status">Loading events…</p>}

          {isAdmin && editor && (
            <dialog
              ref={editorDialogRef}
              onCancel={(e) => {
                e.preventDefault();
                if (!pending) closeEditor();
              }}
              className={`${dialogClass} max-w-2xl`}
            >
              {writeError && (
                <p role="alert" className="text-red-dark">
                  {writeError}
                </p>
              )}
              <EventEditor
                key={editor.event?.id ?? "new"}
                event={editor.event}
                disabled={pending}
                onClose={closeEditor}
                onSave={(fields) => {
                  if (!isAdmin) return Promise.resolve(false);
                  const eventId = editor.event?.id;
                  return write(
                    () =>
                      eventId
                        ? updateDoc(doc(db, "events", eventId), fields)
                        : addDoc(collection(db, "events"), {
                            ...fields,
                            participantIds: [],
                          }),
                    "The event could not be saved.",
                  );
                }}
              />
              {editor.event && (
                <button
                  type="button"
                  disabled={pending}
                  className={`${outlineButton} text-red-dark`}
                  onClick={async () => {
                    const event = editor.event;
                    if (
                      !isAdmin ||
                      !event ||
                      !window.confirm(
                        `Remove "${event.title}" and its volunteer signups?`,
                      )
                    )
                      return;
                    if (
                      await write(
                        () => deleteDoc(doc(db, "events", event.id)),
                        "The event could not be removed.",
                      )
                    ) {
                      closeEditor();
                    }
                  }}
                >
                  Remove Event
                </button>
              )}
            </dialog>
          )}

          {isAdmin && rosterId && (
            <dialog
              ref={rosterRef}
              onCancel={(e) => {
                e.preventDefault();
                closeRoster();
              }}
              className={`${dialogClass} max-w-md`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="volunteer-roster-heading" className="text-xl">
                  {rosterEvent
                    ? `Signups for ${rosterEvent.title}`
                    : "Event Signups"}
                </h2>
                <button
                  type="button"
                  className={outlineButton}
                  onClick={closeRoster}
                >
                  Close
                </button>
              </div>
              {!rosterEvent && <p>This event is no longer available.</p>}
              {rosterEvent && assignedIds.length === 0 && (
                <p>No one has signed up yet.</p>
              )}
              {rosterEvent && assignedIds.length > 0 && (
                <>
                  {rosterError && (
                    <p role="alert" className="text-red-dark">
                      {rosterError}
                    </p>
                  )}
                  {!signupNames && !rosterError && (
                    <p role="status">Loading signups…</p>
                  )}
                  {signupNames && (
                    <ul className="divide-y divide-cream-medium">
                      {assignedIds.map((id) => (
                        <li key={id} className="wrap-break-word py-2">
                          {signupNames.get(id) || "Unknown account"}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </dialog>
          )}

          {!isAdmin && events && (
            <section>
              <h2 className="mb-4 text-2xl">My Events</h2>
              {myEvents.length ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {myEvents.map(eventCard)}
                </div>
              ) : (
                <p>You haven’t signed up for any events yet.</p>
              )}
            </section>
          )}

          <section>
            <h2 className="mb-4 text-2xl">All Events</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {isAdmin && (
                <button
                  type="button"
                  disabled={pending}
                  className="min-h-64 rounded-xl border border-dashed border-green-light text-xl text-green-dark hover:bg-green-verylight"
                  onClick={() => openEditor()}
                >
                  + Add New Event
                </button>
              )}
              {allEvents.map(eventCard)}
            </div>
            {!isAdmin && events && !allEvents.length && (
              <p>No other events right now.</p>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
