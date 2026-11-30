import { useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import LabeledInput from "./LabeledInput";
import type { EventData } from "../types";

type EventFields = Omit<EventData, "id" | "participantIds">;

export default function EventEditor({
  event,
  disabled,
  onSave,
  onClose,
}: {
  event?: EventData;
  disabled: boolean;
  onSave: (fields: EventFields) => Promise<boolean>;
  onClose: () => void;
}) {
  const date = event?.date.toDate();
  const existingDate = date
    ? [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map((part) => String(part).padStart(2, "0"))
        .join("-")
    : "";
  const [fields, setFields] = useState({
    title: event?.title ?? "",
    date: existingDate,
    startTime: event?.startTime ?? "",
    endTime: event?.endTime ?? "",
    location: event?.location ?? "",
  });
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { title, date, startTime, endTime, location } = fields;
    if (!title.trim() || !startTime.trim() || !endTime.trim() || !location.trim()) {
      setError("Enter a title, start time, end time, and location.");
      return;
    }

    setError("");
    const saved = await onSave({
      title: title.trim(),
      date: event && date === existingDate
        ? event.date
        : Timestamp.fromDate(new Date(`${date}T00:00:00`)),
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      location: location.trim(),
    });
    if (saved) onClose();
  }

  return (
    <form onSubmit={submit}>
      <h2 id="event-editor-title" className="mb-4 text-xl">{event ? "Edit Event" : "Add New Event"}</h2>
      <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
        <LabeledInput
          inputName="title"
          labelText="Title"
          required
          value={fields.title}
          onChange={(e) => setFields({ ...fields, title: e.target.value })}
        />
        <LabeledInput
          inputName="date"
          labelText="Date"
          inputType="date"
          required
          value={fields.date}
          onChange={(e) => setFields({ ...fields, date: e.target.value })}
        />
        <LabeledInput
          inputName="startTime"
          labelText="Start time (e.g. 2:00 PM)"
          required
          value={fields.startTime}
          onChange={(e) => setFields({ ...fields, startTime: e.target.value })}
        />
        <LabeledInput
          inputName="endTime"
          labelText="End time (e.g. 4:00 PM)"
          required
          value={fields.endTime}
          onChange={(e) => setFields({ ...fields, endTime: e.target.value })}
        />
        <LabeledInput
          inputName="location"
          labelText="Location"
          required
          value={fields.location}
          onChange={(e) => setFields({ ...fields, location: e.target.value })}
        />
        {error && <p role="alert" className="text-red-dark sm:col-span-2">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-grayscale-4 bg-white px-4 py-2 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded border border-green-medium bg-green-medium px-4 py-2 text-white disabled:opacity-50"
          >
            Save Event
          </button>
        </div>
      </fieldset>
    </form>
  );
}
