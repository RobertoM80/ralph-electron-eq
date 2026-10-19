/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/dom";

import { DEFAULT_EQ_FREQUENCIES, THIRTY_BAND_FREQUENCIES } from "../src/renderer/audio/eq";
import { DEFAULT_PRESET_LABELS, renderAppLayout } from "../src/renderer/ui/layout";

describe("ui layout dom", () => {
  beforeEach(() => {
    document.body.innerHTML = renderAppLayout({
      frequencies: DEFAULT_EQ_FREQUENCIES,
      presets: DEFAULT_PRESET_LABELS
    });
  });

  it("renders accessible controls for the EQ layout", () => {
    expect(screen.getByLabelText("Master volume")).toBeInTheDocument();
    expect(screen.getByLabelText("32Hz gain")).toBeInTheDocument();
    expect(screen.getByLabelText("Input source")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Audio Engine" })).toBeInTheDocument();
  });

  it("renders all thirty labelled faders and the selected header mode", () => {
    document.body.innerHTML = renderAppLayout({
      frequencies: THIRTY_BAND_FREQUENCIES,
      presets: DEFAULT_PRESET_LABELS
    });
    expect(screen.getByLabelText("EQ bands")).toHaveValue("30");
    const faders = document.querySelectorAll(".eq-band__slider");
    expect(faders).toHaveLength(30);
    expect(Array.from(faders).map((fader) => fader.getAttribute("data-band"))).toEqual(
      Array.from({ length: 30 }, (_, i) => `${i}`)
    );
    expect(screen.getByLabelText("25Hz gain")).toBeEnabled();
    expect(screen.getByLabelText("1.25kHz gain")).toBeEnabled();
    expect(screen.getByLabelText("3.15kHz gain")).toBeEnabled();
    expect(screen.getByLabelText("20kHz gain")).toBeEnabled();
  });
});
