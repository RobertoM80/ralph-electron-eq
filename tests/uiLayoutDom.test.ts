/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/dom";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  DEFAULT_EQ_FREQUENCIES,
  THIRTY_BAND_FREQUENCIES,
  getEqFrequencies
} from "../src/renderer/audio/eq";
import { DEFAULT_PRESET_LABELS, renderAppLayout } from "../src/renderer/ui/layout";

describe("ui layout dom", () => {
  it.each([10, 30] as const)(
    "preserves the complete shell ID inventory and labelled controls for %i bands",
    (count) => {
      const frequencies = getEqFrequencies(count);
      const shell = new DOMParser().parseFromString(
        readFileSync(path.join(__dirname, "../src/renderer/index.html"), "utf8"),
        "text/html"
      );
      document.body.innerHTML = shell.body.innerHTML;
      document.getElementById("app")!.innerHTML = renderAppLayout({
        frequencies,
        presets: DEFAULT_PRESET_LABELS
      });
      const ids = Array.from(document.querySelectorAll("[id]"), (element) => element.id).sort();
      expect(ids).toEqual([
        "app",
        "audio-input",
        "audio-output",
        "audio-status",
        "audio-visualizer",
        "band-count",
        "band-mode-error",
        "bypass-status",
        "bypass-toggle",
        "eq-bands",
        "freq-response",
        "high-cut-frequency",
        "high-cut-toggle",
        "high-cut-value",
        "input-meter",
        "input-meter-value",
        "load-preset",
        "low-cut-frequency",
        "low-cut-toggle",
        "low-cut-value",
        "master-value",
        "master-volume",
        "mono-toggle",
        "output-meter",
        "output-meter-value",
        "preset-name",
        "preset-save-note",
        "preset-select",
        "q-factor",
        "q-value",
        "refresh-inputs",
        "reset-flat",
        "save-preset",
        "start-audio"
      ]);
      expect(document.querySelectorAll('[id="app"]')).toHaveLength(1);
      frequencies.forEach((frequency, index) => {
        const label = frequency >= 1000 ? `${frequency / 1000}kHz` : `${frequency}Hz`;
        expect(screen.getByRole("slider", { name: `${label} gain` })).toHaveAttribute(
          "data-band",
          `${index}`
        );
      });
      for (const name of ["Bypass EQ", "Low-cut enabled", "High-cut enabled", "Mono"]) {
        expect(screen.getByRole("checkbox", { name })).toBeEnabled();
      }
      expect(screen.getByLabelText("Preset name")).toBeEnabled();
      expect(screen.getByRole("button", { name: "Reset Flat" })).toBeEnabled();
    }
  );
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
