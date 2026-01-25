/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/dom";

import { DEFAULT_EQ_FREQUENCIES } from "../src/renderer/audio/eq";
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
});
