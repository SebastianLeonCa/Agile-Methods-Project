// TypeScript types matching the database (supabase/migrations).

export const SPOT_TYPES = ["park", "beach", "street", "river", "other"] as const;
export const URGENCIES = ["low", "medium", "high"] as const;
export const SPOT_STATUSES = ["dirty", "planned", "clean"] as const;

export type SpotType = (typeof SPOT_TYPES)[number];
export type Urgency = (typeof URGENCIES)[number];
export type SpotStatus = (typeof SPOT_STATUSES)[number];

export type Spot = {
  id: string;
  created_by: string | null;
  title: string;
  description: string | null;
  type: SpotType;
  urgency: Urgency;
  status: SpotStatus;
  lat: number;
  lng: number;
  address: string | null;
  before_photo_url: string | null;
  after_photo_url: string | null;
  dangerous_waste: boolean;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  username: string;
  avatar_url: string | null;
  home_area: string | null;
  home_lat: number | null;
  home_lng: number | null;
  created_at: string;
};

/** A spot as loaded for the map: with the ids of users who confirmed it is still dirty. */
export type MapSpot = Spot & { spot_confirmations: { user_id: string }[]; events: SpotEvent[] };

export const EVENT_STATUSES = ["scheduled", "cancelled", "completed"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type CleanupEvent = {
  id: string;
  spot_id: string;
  organizer_id: string;
  group_id: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  meeting_point: string;
  max_volunteers: number | null;
  supplies: string[];
  donation_url: string | null;
  status: EventStatus;
  bags_collected: number | null;
  created_at: string;
};

export type PublicProfile = Pick<Profile, "username" | "avatar_url">;

/** An event as listed on /events: with its spot and the ids of who is going. */
export type EventListItem = CleanupEvent & {
  spot: Pick<Spot, "id" | "title" | "lat" | "lng" | "address" | "before_photo_url" | "urgency" | "type">;
  event_attendees: { user_id: string }[];
};

/** A spot's events as loaded for the map. */
export type SpotEvent = Pick<CleanupEvent, "id" | "title" | "starts_at" | "status">;

export type Group = {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  created_at: string;
};

export type GroupRole = "owner" | "member";

export type Friendship = {
  user_id: string;
  friend_id: string;
  status: "pending" | "accepted";
  created_at: string;
};

export type EventComment = {
  id: string;
  event_id: string;
  user_id: string;
  body: string;
  created_at: string;
};

export type NotificationKind = "new_spot_near_me" | "spot_cleaned" | "event_reminder";

export type AppNotification = {
  id: string;
  user_id: string;
  kind: NotificationKind;
  payload: { spot_id?: string; event_id?: string; title?: string; distance_km?: number; starts_at?: string };
  read_at: string | null;
  created_at: string;
};

export const REPORT_TARGETS = ["spot", "event", "comment"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];
