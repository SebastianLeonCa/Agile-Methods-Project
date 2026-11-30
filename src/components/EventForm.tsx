"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { createEvent, type EventFormState, type EventFormValues, updateEvent } from "@/app/events/actions";
import { Alert, buttonClass, chipClass, Field, inputClass, secondaryButtonClass } from "@/components/ui";
import { COMMON_SUPPLIES } from "@/lib/events";
import { MAX_VOLUNTEERS } from "@/lib/validation";

type Shared = {
  initial: EventFormValues;
  cancelHref: string;
  /** Groups the user is in, for "group cleanup". */
  groups: { id: string; name: string }[];
};
type Props = Shared &
  ({ mode: "create"; spotId: string } | { mode: "edit"; eventId: string; originalStartsAt: string });

/** Create or edit a cleanup event. Dates are in the community's time zone (see EVENT_TIME_ZONE). */
export default function EventForm(props: Props) {
  const [state, formAction, pending] = useActionState<EventFormState, FormData>(
    props.mode === "create" ? createEvent : updateEvent,
    {},
  );
  const errors = state.errors ?? {};
  // Ids are unique per mode: Next keeps the visited "new" page alive (hidden) next to the "edit" page,
  // and a shared id would point the labels at the hidden form's fields.
  const id = (field: string) => `${props.mode}-${field}`;
  const values = state.values ?? props.initial;
  const otherSupplies = values.supplies.filter((s) => !COMMON_SUPPLIES.includes(s)).join(", ");

  return (
    <form action={formAction} noValidate className="space-y-6">
      {state.message && <Alert kind="error">{state.message}</Alert>}
      {props.mode === "create" ? (
        <input type="hidden" name="spotId" value={props.spotId} />
      ) : (
        <>
          <input type="hidden" name="eventId" value={props.eventId} />
          <input type="hidden" name="originalStartsAt" value={props.originalStartsAt} />
        </>
      )}

      <Field label="Title" name={id("title")} error={errors.title}>
        <input id={id("title")} name="title" defaultValue={values.title} maxLength={100} aria-invalid={!!errors.title} className={inputClass} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Date and time" name={id("startsAt")} error={errors.startsAt} hint="Pittsburgh time (ET)">
          <input
            id={id("startsAt")}
            name="startsAt"
            type="datetime-local"
            defaultValue={values.startsAt}
            aria-invalid={!!errors.startsAt}
            className={inputClass}
          />
        </Field>
        <Field label="Max volunteers (optional)" name={id("maxVolunteers")} error={errors.maxVolunteers} hint="Leave empty for no limit">
          <input
            id={id("maxVolunteers")}
            name="maxVolunteers"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_VOLUNTEERS}
            defaultValue={values.maxVolunteers}
            aria-invalid={!!errors.maxVolunteers}
            className={inputClass}
          />
        </Field>
      </div>

      {props.groups.length > 0 && (
        <Field label="Group (optional)" name={id("groupId")} hint="Make it a group cleanup: it shows on the group's page.">
          <select id={id("groupId")} name="groupId" defaultValue={values.groupId} className={inputClass}>
            <option value="">No group</option>
            {props.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Meeting point" name={id("meetingPoint")} error={errors.meetingPoint} hint="Where volunteers should meet, e.g. the park entrance">
        <input
          id={id("meetingPoint")}
          name="meetingPoint"
          defaultValue={values.meetingPoint}
          maxLength={200}
          aria-invalid={!!errors.meetingPoint}
          className={inputClass}
        />
      </Field>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Supplies to bring</legend>
        <div className="flex flex-wrap gap-2">
          {COMMON_SUPPLIES.map((item) => (
            <label key={item} className={`${chipClass} group`}>
              <input type="checkbox" name="supplies" value={item} defaultChecked={values.supplies.includes(item)} className="sr-only" />
              <Check className="hidden size-3.5 group-has-checked:block" aria-hidden />
              {item}
            </label>
          ))}
        </div>
        <label htmlFor={id("otherSupplies")} className="sr-only">
          Other supplies
        </label>
        <input
          id={id("otherSupplies")}
          name="otherSupplies"
          defaultValue={otherSupplies}
          placeholder="Other supplies, separated by commas"
          maxLength={300}
          className={inputClass}
        />
        {errors.supplies && <p className="text-sm text-red-700">{errors.supplies}</p>}
      </fieldset>

      <Field label="Description (optional)" name={id("description")} error={errors.description}>
        <textarea id={id("description")} name="description" defaultValue={values.description} rows={3} maxLength={1000} className={inputClass} />
      </Field>

      <Field
        label="Donation link (optional)"
        name="donationUrl"
        error={errors.donationUrl}
        hint="A link to an external fundraiser for supplies. CleanUp Map never handles payments."
      >
        <input
          id={id("donationUrl")}
          name="donationUrl"
          type="url"
          defaultValue={values.donationUrl}
          placeholder="https://"
          maxLength={300}
          aria-invalid={!!errors.donationUrl}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-6 sm:flex-row sm:justify-end">
        <Link href={props.cancelHref} className={secondaryButtonClass}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={`${buttonClass} px-6`}>
          {props.mode === "create" ? (pending ? "Creating…" : "Create event") : pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
