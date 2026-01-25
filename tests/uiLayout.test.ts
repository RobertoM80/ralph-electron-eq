import { DEFAULT_EQ_FREQUENCIES } from "../src/renderer/audio/eq";
import {
  DEFAULT_PRESET_LABELS,
  formatFrequencyLabel,
  renderAppLayout,
  renderEqSliders,
  renderPresetButtons
} from "../src/renderer/ui/layout";

describe("ui layout helpers", () => {
  it("formats frequency labels for Hz and kHz", () => {
    expect(formatFrequencyLabel(125)).toBe("125Hz");
    expect(formatFrequencyLabel(1000)).toBe("1kHz");
    expect(formatFrequencyLabel(1500)).toBe("1.5kHz");
    expect(formatFrequencyLabel(16000)).toBe("16kHz");
  });

  it("renders eq slider markup for each band", () => {
    const html = renderEqSliders(DEFAULT_EQ_FREQUENCIES);
    expect(html).toContain('data-band="0"');
    expect(html).toContain('data-band="9"');
    expect(html).toContain("32Hz");
    expect(html).toContain("1kHz");
  });

  it("renders preset buttons", () => {
    const html = renderPresetButtons(DEFAULT_PRESET_LABELS);
    DEFAULT_PRESET_LABELS.forEach((preset) => {
      expect(html).toContain(preset);
    });
  });

  it("renders the full app layout with expected anchors", () => {
    const html = renderAppLayout({
      frequencies: DEFAULT_EQ_FREQUENCIES,
      presets: DEFAULT_PRESET_LABELS
    });
    expect(html).toContain('id="audio-input"');
    expect(html).toContain('id="start-audio"');
    expect(html).toContain('id="audio-visualizer"');
    expect(html).toContain('id="freq-response"');
    expect(html).toContain('id="master-volume"');
    expect(html).toContain('id="bypass-toggle"');
    expect(html).toContain('id="preset-name"');
    expect(html).toContain('id="save-preset"');
    expect(html).toContain('id="preset-select"');
    expect(html).toContain('id="load-preset"');
    expect(html).toContain('id="reset-flat"');
  });
});
