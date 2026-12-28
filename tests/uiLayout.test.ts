import { DEFAULT_EQ_FREQUENCIES } from "../src/renderer/audio/eq";
import {
  DEFAULT_PRESET_LABELS,
  formatFrequencyLabel,
  renderAppLayout,
  renderBandEditors,
  renderEqSliders
} from "../src/renderer/ui/layout";

describe("ui layout helpers", () => {
  it("formats frequency labels for Hz and kHz", () => {
    expect(formatFrequencyLabel(125)).toBe("125Hz");
    expect(formatFrequencyLabel(1000)).toBe("1kHz");
    expect(formatFrequencyLabel(1500)).toBe("1.5kHz");
    expect(formatFrequencyLabel(16000)).toBe("16kHz");
    expect(formatFrequencyLabel(1250)).toBe("1.25kHz");
    expect(formatFrequencyLabel(3150)).toBe("3.15kHz");
  });

  it("renders eq slider markup for each band", () => {
    const html = renderEqSliders(DEFAULT_EQ_FREQUENCIES);
    expect(html).toContain('data-band="0"');
    expect(html).toContain('data-band="29"');
    expect(html).toContain("31.5Hz");
    expect(html).toContain("1kHz");
  });

  it("renders an editor for every parametric band", () => {
    const html = renderBandEditors();
    expect(html.match(/<fieldset/g)).toHaveLength(10);
    expect(html).toContain('aria-label="Band 10 Hz"');
  });

  it("renders the full app layout with expected anchors", () => {
    const html = renderAppLayout({
      frequencies: DEFAULT_EQ_FREQUENCIES,
      presets: DEFAULT_PRESET_LABELS
    });
    expect(html).toContain('id="audio-input"');
    expect(html).toContain('id="start-audio"');
    expect(html).toContain('id="freq-response"');
    expect(html).toContain('id="master-volume"');
    expect(html).toContain('id="bypass-toggle"');
    expect(html).toContain('id="preset-name"');
    expect(html).toContain('id="save-preset"');
    expect(html).toContain('id="preset-select"');
  });
});
