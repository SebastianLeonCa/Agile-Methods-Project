import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import ShareButton from "@/components/ShareButton";

describe("BeforeAfterSlider", () => {
  it("shows both photos and moves the cut when the slider is dragged", () => {
    render(<BeforeAfterSlider before="/before.jpg" after="/after.jpg" title="Lake" />);
    const before = screen.getByRole("img", { name: "Before photo of Lake" });
    expect(screen.getByRole("img", { name: "After photo of Lake" })).toHaveAttribute("src", "/after.jpg");
    expect(before.style.clipPath).toBe("inset(0 50% 0 0)");

    fireEvent.change(screen.getByRole("slider", { name: "Compare before and after" }), { target: { value: "80" } });
    expect(before.style.clipPath).toBe("inset(0 20% 0 0)");
  });
});

describe("ShareButton", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("opens the share sheet when the browser supports it", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    render(<ShareButton title="Clean!" text="Look" path="/map?spot=s1" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
    expect(share).toHaveBeenCalledWith({ title: "Clean!", text: "Look", url: "http://localhost:3000/map?spot=s1" });
    delete (navigator as { share?: unknown }).share;
  });

  it("copies the link when sharing isn't supported", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<ShareButton title="Clean!" text="Look" path="/events/e1" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
    expect(writeText).toHaveBeenCalledWith("http://localhost:3000/events/e1");
    expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });
});
