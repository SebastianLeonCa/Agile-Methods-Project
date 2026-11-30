// "My impact": numbers and badges computed from what the user did (no extra table).

/** A completed cleanup the user organized or joined. */
export type Cleanup = { id: string; spot_id: string; bags_collected: number | null };

export type Impact = {
  spotsReported: number;
  cleanupsAttended: number;
  spotsCleaned: number;
  bags: number;
};

/** Cleanups can appear twice (organized and joined): each event counts once. */
export function computeImpact(spotsReported: number, cleanups: Cleanup[]): Impact {
  const events = new Map(cleanups.map((c) => [c.id, c]));
  const unique = [...events.values()];
  return {
    spotsReported,
    cleanupsAttended: unique.length,
    spotsCleaned: new Set(unique.map((c) => c.spot_id)).size,
    bags: unique.reduce((sum, c) => sum + (c.bags_collected ?? 0), 0),
  };
}

export type Badge = {
  id: "first-report" | "first-cleanup" | "five-cleanups" | "ten-cleanups";
  label: string;
  description: string;
  earned: boolean;
  /** How far along, e.g. 3 of 5. */
  progress: { value: number; goal: number };
};

export function computeBadges(impact: Impact): Badge[] {
  const badge = (id: Badge["id"], label: string, description: string, value: number, goal: number): Badge => ({
    id,
    label,
    description,
    earned: value >= goal,
    progress: { value: Math.min(value, goal), goal },
  });
  return [
    badge("first-report", "First report", "Report your first dirty spot.", impact.spotsReported, 1),
    badge("first-cleanup", "First cleanup", "Take part in your first cleanup.", impact.cleanupsAttended, 1),
    badge("five-cleanups", "5 cleanups", "Take part in 5 cleanups.", impact.cleanupsAttended, 5),
    badge("ten-cleanups", "10 cleanups", "Take part in 10 cleanups.", impact.cleanupsAttended, 10),
  ];
}
