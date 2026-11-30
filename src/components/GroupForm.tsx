"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createGroup, type GroupFormState, type GroupFormValues, updateGroup } from "@/app/groups/actions";
import { Alert, buttonClass, Field, inputClass, secondaryButtonClass } from "@/components/ui";

type Props = { initial: GroupFormValues; cancelHref: string } & ({ mode: "create" } | { mode: "edit"; groupId: string });

export default function GroupForm(props: Props) {
  const [state, formAction, pending] = useActionState<GroupFormState, FormData>(
    props.mode === "create" ? createGroup : updateGroup,
    {},
  );
  const errors = state.errors ?? {};
  // Ids are unique per mode: Next keeps the visited "new" page alive (hidden) next to the "edit" page,
  // and a shared id would point the labels at the hidden form's fields.
  const id = (field: string) => `${props.mode}-${field}`;
  const values = state.values ?? props.initial;

  return (
    <form action={formAction} noValidate className="space-y-6">
      {state.message && <Alert kind="error">{state.message}</Alert>}
      {props.mode === "edit" && <input type="hidden" name="groupId" value={props.groupId} />}

      <Field label="Group name" name={id("name")} error={errors.name} hint="e.g. Oakland Neighbors, CMU Green Team">
        <input id={id("name")} name="name" defaultValue={values.name} maxLength={60} aria-invalid={!!errors.name} className={inputClass} />
      </Field>
      <Field label="Description (optional)" name={id("description")} error={errors.description}>
        <textarea
          id={id("description")}
          name="description"
          defaultValue={values.description}
          rows={4}
          maxLength={500}
          placeholder="Who you are and where you clean up"
          className={inputClass}
        />
      </Field>

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-6 sm:flex-row sm:justify-end">
        <Link href={props.cancelHref} className={secondaryButtonClass}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={`${buttonClass} px-6`}>
          {props.mode === "create" ? (pending ? "Creating…" : "Create group") : pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
