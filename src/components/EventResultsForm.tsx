"use client";

import { Camera, LoaderCircle, PartyPopper, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { postResults, type ResultsState } from "@/app/events/actions";
import { Alert, buttonClass, Field, inputClass, secondaryButtonClass } from "@/components/ui";
import { compressImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { MAX_BAGS } from "@/lib/validation";

/** Organizer only: "after" photo + bags collected → event completed, spot clean. */
export default function EventResultsForm({ eventId, userId }: { eventId: string; userId: string }) {
  const [state, formAction, pending] = useActionState<ResultsState, FormData>(postResults, {});
  const errors = state.errors ?? {};
  const [photoUrl, setPhotoUrl] = useState("");
  const [bags, setBags] = useState(""); // controlled: kept when the form shows an error
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const blob = await compressImage(file);
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const supabase = createClient();
      const { error } = await supabase.storage.from("spot-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      setPhotoUrl(supabase.storage.from("spot-photos").getPublicUrl(path).data.publicUrl);
    } catch {
      setUploadError("Could not upload that photo. Try a JPEG or PNG image.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <section aria-label="Post results" className="space-y-4 rounded-2xl border border-brand/30 bg-brand-soft/40 p-4 sm:p-5">
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <PartyPopper className="size-4.5 text-brand" aria-hidden /> Cleanup done? Post the results
        </h3>
        <p className="mt-1 text-sm text-muted">Add an &ldquo;after&rdquo; photo and the bags collected. The spot turns clean on the map.</p>
      </div>

      <form action={formAction} noValidate className="space-y-4">
        {state.message && <Alert kind="error">{state.message}</Alert>}
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="photoUrl" value={photoUrl} />

        <div className="space-y-2">
          <p className="text-sm font-medium">&ldquo;After&rdquo; photo</p>
          {photoUrl ? (
            <figure className="relative overflow-hidden rounded-xl bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl} alt="After photo preview" className="aspect-[16/10] w-full object-cover" />
              <button
                type="button"
                onClick={() => setPhotoUrl("")}
                className="absolute top-2 right-2 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium shadow-md hover:bg-surface"
              >
                <Trash2 className="size-3.5" aria-hidden /> Remove photo
              </button>
            </figure>
          ) : (
            <label className={`${secondaryButtonClass} w-full cursor-pointer focus-within:ring-4 focus-within:ring-brand/20`}>
              {uploading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />}
              {uploading ? "Uploading…" : "Add the after photo"}
              <input type="file" accept="image/*" onChange={onPhotoChange} disabled={uploading} aria-label="After photo" className="sr-only" />
            </label>
          )}
          {(uploadError || errors.photo) && <p className="text-sm text-red-700">{uploadError || errors.photo}</p>}
        </div>

        <Field label="Bags collected" name="bags" error={errors.bags}>
          <input
            id="bags"
            name="bags"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_BAGS}
            value={bags}
            onChange={(e) => setBags(e.target.value)}
            aria-invalid={!!errors.bags}
            className={inputClass}
          />
        </Field>

        <button type="submit" disabled={pending || uploading} className={`${buttonClass} w-full`}>
          {pending ? "Posting…" : "Post results and mark spot clean"}
        </button>
      </form>
    </section>
  );
}
