import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import SpotDetails from "@/components/SpotDetails";
import { makeSpot } from "./fixtures";

describe("SpotDetails", () => {
  it("shows the spot's photo, title, description, badges, address and date", () => {
    render(<SpotDetails spot={makeSpot()} onClose={() => {}} />);

    expect(screen.getByRole("heading", { name: "Plastic around Panther Hollow Lake" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Photo of Plastic around Panther Hollow Lake" })).toHaveAttribute(
      "src",
      "https://picsum.photos/seed/cleanup-1/800/600",
    );
    expect(screen.getByText("Bottles and plastic bags along the edge of the lake.")).toBeInTheDocument();
    expect(screen.getByText("Park")).toBeInTheDocument();
    expect(screen.getByText("High urgency")).toBeInTheDocument();
    expect(screen.getByText("Needs cleanup")).toBeInTheDocument();
    expect(screen.getByText(/Panther Hollow Lake, Schenley Park, Pittsburgh/)).toBeInTheDocument();
    expect(screen.getByText("Reported Nov 1, 2026")).toBeInTheDocument();
  });

  it("shows a before & after slider and a share button for a cleaned spot", () => {
    render(
      <SpotDetails
        spot={makeSpot({ status: "clean", after_photo_url: "https://picsum.photos/seed/after/800/600" })}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("img", { name: /^Before photo of/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^After photo of/ })).toBeInTheDocument();
    expect(screen.getByText("Clean")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Compare before and after" })).toBeInTheDocument();
    expect(screen.getByText("Cleaned up by the community!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it("calls onClose when the close button is clicked", () => {
    const onClose = vi.fn();
    render(<SpotDetails spot={makeSpot()} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("lets users confirm a spot is still dirty and shows how many did", () => {
    const onConfirm = vi.fn();
    const props = { count: 2, mine: false, pending: false, onConfirm };
    const { rerender } = render(<SpotDetails spot={makeSpot()} onClose={() => {}} confirmations={props} />);
    expect(screen.getByText("2 people have confirmed it is still dirty.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm still dirty" }));
    expect(onConfirm).toHaveBeenCalledOnce();

    rerender(<SpotDetails spot={makeSpot()} onClose={() => {}} confirmations={{ ...props, count: 3, mine: true }} />);
    expect(screen.getByRole("button", { name: "You confirmed it" })).toBeDisabled();
  });

  it("does not ask to confirm a clean spot", () => {
    const confirmations = { count: 0, mine: false, pending: false, onConfirm: () => {} };
    render(<SpotDetails spot={makeSpot({ status: "clean" })} onClose={() => {}} confirmations={confirmations} />);
    expect(screen.queryByRole("button", { name: "Confirm still dirty" })).not.toBeInTheDocument();
  });

  it("links to the spot's upcoming cleanup and lets users organize one", () => {
    const onOrganize = vi.fn();
    const event = { id: "e1", title: "Saturday lake cleanup", starts_at: "2026-12-05T15:00:00Z", status: "scheduled" as const };
    render(<SpotDetails spot={makeSpot({ status: "planned" })} onClose={() => {}} events={[event]} onOrganize={onOrganize} />);

    expect(screen.getByRole("link", { name: /Saturday lake cleanup/ })).toHaveAttribute("href", "/events/e1");
    expect(screen.getByText("Sat, Dec 5, 10:00 AM")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Organize another cleanup" }));
    expect(onOrganize).toHaveBeenCalledOnce();
  });

  it("does not offer to organize a cleanup for a clean spot", () => {
    render(<SpotDetails spot={makeSpot({ status: "clean" })} onClose={() => {}} onOrganize={() => {}} />);
    expect(screen.queryByRole("button", { name: /Organize/ })).not.toBeInTheDocument();
  });
});
