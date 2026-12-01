import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SafetyTipsModal from "@/components/SafetyTipsModal";
import SpotDetails from "@/components/SpotDetails";
import { pinHtml } from "@/lib/map";
import { badgeLabel, describeNotification, reportReason, SAFETY_TIPS, unreadCount } from "@/lib/notifications";
import { makeSpot } from "./fixtures";

describe("describeNotification", () => {
  it("describes a new spot near home, with the distance, linking to the spot", () => {
    expect(describeNotification({ kind: "new_spot_near_me", payload: { spot_id: "s1", title: "Bottles", distance_km: 1.2 } })).toEqual({
      title: "New spot near you",
      body: "“Bottles” was reported 1.2 km from home.",
      href: "/map?spot=s1",
    });
  });

  it("tells reporters their spot got cleaned", () => {
    const view = describeNotification({ kind: "spot_cleaned", payload: { spot_id: "s2", title: "Tires" } });
    expect(view.title).toBe("Your reported spot got cleaned!");
    expect(view.href).toBe("/map?spot=s2");
  });

  it("reminds about tomorrow's cleanup in Pittsburgh time, linking to the event", () => {
    const view = describeNotification({
      kind: "event_reminder",
      payload: { event_id: "e1", title: "Lake sweep", starts_at: "2026-12-05T15:00:00Z" },
    });
    expect(view.body).toBe("“Lake sweep” starts Sat, Dec 5, 10:00 AM. Don't forget gloves!");
    expect(view.href).toBe("/events/e1");
  });
});

describe("unread badge", () => {
  it("counts unread notifications and caps the label at 9+", () => {
    expect(unreadCount([{ read_at: null }, { read_at: "2026-11-30T12:00:00Z" }, { read_at: null }])).toBe(2);
    expect(badgeLabel(3)).toBe("3");
    expect(badgeLabel(12)).toBe("9+");
  });
});

describe("reportReason", () => {
  it("stores the reason with optional details", () => {
    expect(reportReason("Spam", "  ")).toBe("Spam");
    expect(reportReason("Fake or wrong", " There is no litter here ")).toBe("Fake or wrong: There is no litter here");
  });
});

describe("dangerous waste", () => {
  it("adds a warning badge to the pin", () => {
    expect(pinHtml("high")).not.toContain("pin-danger");
    expect(pinHtml("high", true)).toContain('class="pin-danger"');
  });

  it("warns on the spot details and hides the flag button once flagged", () => {
    const onFlag = vi.fn();
    const { rerender } = render(<SpotDetails spot={makeSpot()} onClose={() => {}} onFlagDangerous={onFlag} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Flag dangerous waste" }));
    expect(onFlag).toHaveBeenCalledOnce();

    rerender(<SpotDetails spot={makeSpot({ dangerous_waste: true })} onClose={() => {}} onFlagDangerous={onFlag} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Don't touch it");
    expect(screen.queryByRole("button", { name: "Flag dangerous waste" })).not.toBeInTheDocument();
  });

  it("offers to report someone else's spot, not your own", () => {
    const { rerender } = render(<SpotDetails spot={makeSpot({ created_by: "ana" })} onClose={() => {}} userId="me" />);
    expect(screen.getByRole("button", { name: "Report this spot" })).toBeInTheDocument();
    rerender(<SpotDetails spot={makeSpot({ created_by: "me" })} onClose={() => {}} userId="me" />);
    expect(screen.queryByRole("button", { name: "Report this spot" })).not.toBeInTheDocument();
  });
});

describe("SafetyTipsModal", () => {
  it("shows every tip, an extra warning for dangerous waste, and joins on confirm", () => {
    const onConfirm = vi.fn();
    render(<SafetyTipsModal dangerous pending={false} onConfirm={onConfirm} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Before you go: stay safe" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(SAFETY_TIPS.length);
    expect(screen.getByRole("alert")).toHaveTextContent("Dangerous waste was reported here");
    fireEvent.click(screen.getByRole("button", { name: "Got it, I'm going" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
