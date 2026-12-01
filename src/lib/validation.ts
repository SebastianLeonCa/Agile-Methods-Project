// Form validation shared by server actions and tests. Each returns { field: message } for invalid fields.
import { SPOT_TYPES, URGENCIES } from "@/lib/types";

export type FieldErrors = Record<string, string>;

const USERNAME_RE = /^[a-z0-9_]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;

export const USERNAME_HINT = "3–30 characters: lowercase letters, numbers or _";

export function validateUsername(username: string): string | undefined {
  if (!USERNAME_RE.test(username)) return `Username must be ${USERNAME_HINT}.`;
}

export function validateSignup(input: {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  const usernameError = validateUsername(input.username);
  if (usernameError) errors.username = usernameError;
  if (!EMAIL_RE.test(input.email)) errors.email = "Enter a valid email address.";
  if (input.password.length < MIN_PASSWORD) errors.password = `Password must be at least ${MIN_PASSWORD} characters.`;
  if (input.confirmPassword !== input.password) errors.confirmPassword = "Passwords do not match.";
  return errors;
}

export function validateProfile(input: {
  username: string;
  homeArea: string;
  homeLat: number | null;
  homeLng: number | null;
}): FieldErrors {
  const errors: FieldErrors = {};
  const usernameError = validateUsername(input.username);
  if (usernameError) errors.username = usernameError;
  if (input.homeArea.length > 100) errors.homeArea = "Home area must be 100 characters or less.";
  const { homeLat: lat, homeLng: lng } = input;
  if ((lat === null) !== (lng === null)) errors.home = "Pick a home location on the map.";
  if (lat !== null && lng !== null && (Math.abs(lat) > 90 || Math.abs(lng) > 180)) {
    errors.home = "Home location is not valid.";
  }
  return errors;
}

export function validateSpot(
  input: {
    title: string;
    description: string;
    type: string;
    urgency: string;
    lat: number | null;
    lng: number | null;
    address: string;
    photoUrl: string;
  },
  photoFolder: string,
): FieldErrors {
  const errors: FieldErrors = {};
  if (input.title.length < 3 || input.title.length > 100) errors.title = "Title must be 3–100 characters.";
  const { lat, lng } = input;
  if (lat === null || lng === null) errors.location = "Tap the map to place the pin.";
  else if (Math.abs(lat) > 90 || Math.abs(lng) > 180) errors.location = "That location is not valid.";
  if (!(SPOT_TYPES as readonly string[]).includes(input.type)) errors.type = "Choose a type.";
  if (!(URGENCIES as readonly string[]).includes(input.urgency)) errors.urgency = "Choose an urgency level.";
  if (input.description.length > 1000) errors.description = "Description must be 1000 characters or less.";
  if (input.address.length > 200) errors.address = "Address must be 200 characters or less.";
  // Only photos uploaded to the reporter's own folder in our bucket.
  const ownPhoto = input.photoUrl.startsWith(photoFolder) && !input.photoUrl.includes("..");
  if (input.photoUrl && !ownPhoto) errors.photo = "Invalid photo. Please upload it again.";
  return errors;
}

export const MAX_VOLUNTEERS = 500;

export function validateEvent(
  input: {
    title: string;
    description: string;
    startsAt: string | null; // ISO, null when the date/time could not be read
    meetingPoint: string;
    maxVolunteers: string;
    supplies: string[];
    donationUrl: string;
  },
  now: Date = new Date(),
): FieldErrors {
  const errors: FieldErrors = {};
  if (input.title.length < 3 || input.title.length > 100) errors.title = "Title must be 3–100 characters.";
  if (input.description.length > 1000) errors.description = "Description must be 1000 characters or less.";
  if (!input.startsAt) errors.startsAt = "Choose a date and time.";
  else if (new Date(input.startsAt) <= now) errors.startsAt = "Choose a date and time in the future.";
  if (input.meetingPoint.length < 3 || input.meetingPoint.length > 200) {
    errors.meetingPoint = "Meeting point must be 3–200 characters.";
  }
  if (input.maxVolunteers !== "") {
    const n = Number(input.maxVolunteers);
    if (!Number.isInteger(n) || n < 1 || n > MAX_VOLUNTEERS) {
      errors.maxVolunteers = `Max volunteers must be a whole number from 1 to ${MAX_VOLUNTEERS}, or empty for no limit.`;
    }
  }
  if (input.supplies.length > 20 || input.supplies.some((s) => s.length > 50)) {
    errors.supplies = "Up to 20 supplies, 50 characters each.";
  }
  if (input.donationUrl) {
    let ok = false;
    try {
      const url = new URL(input.donationUrl);
      ok = (url.protocol === "https:" || url.protocol === "http:") && input.donationUrl.length <= 300;
    } catch {}
    if (!ok) errors.donationUrl = "Enter a full link starting with https://";
  }
  return errors;
}

export const MAX_BAGS = 10000;

export function validateResults(input: { bags: string; photoUrl: string }, photoFolder: string): FieldErrors {
  const errors: FieldErrors = {};
  const n = Number(input.bags);
  if (input.bags === "" || !Number.isInteger(n) || n < 0 || n > MAX_BAGS) {
    errors.bags = "Enter how many bags were collected (a whole number, 0 or more).";
  }
  if (!input.photoUrl) errors.photo = "Add an “after” photo.";
  else if (!input.photoUrl.startsWith(photoFolder) || input.photoUrl.includes("..")) {
    errors.photo = "Invalid photo. Please upload it again.";
  }
  return errors;
}

export function validateGroup(input: { name: string; description: string }): FieldErrors {
  const errors: FieldErrors = {};
  if (input.name.length < 3 || input.name.length > 60) errors.name = "Name must be 3–60 characters.";
  if (input.description.length > 500) errors.description = "Description must be 500 characters or less.";
  return errors;
}

export const MAX_COMMENT = 1000;

/** Error message for a chat message, or undefined when it can be sent. */
export function validateComment(body: string): string | undefined {
  const text = body.trim();
  if (!text) return "Write a message first.";
  if (text.length > MAX_COMMENT) return `Messages can be up to ${MAX_COMMENT} characters.`;
}

/** What to tell the user when Supabase rejects a sign-up (by its error code). */
export function signupErrorMessage(code: string | undefined): string {
  switch (code) {
    case "signup_disabled": // "Allow new users to sign up" is off in Supabase (e.g. during a live demo)
      return "Sign-ups are paused right now. You can still explore the map and events without an account.";
    case "over_email_send_rate_limit":
      return "Too many sign-ups right now. Please try again in an hour.";
    case "weak_password":
      return "That password is too weak. Try a longer one.";
    default:
      return "Could not sign up. Please try again.";
  }
}
