import { DEFAULT_EQ_FREQUENCIES, getEqFrequencies } from "../src/renderer/audio/eq";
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

  it("renders exactly the ten baseline EQ bands and labels", () => {
    expect(DEFAULT_EQ_FREQUENCIES).toEqual([32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]);
    const html = renderEqSliders(DEFAULT_EQ_FREQUENCIES);
    expect(html.match(/class="eq-band__slider"/g)).toHaveLength(10);
    expect(html).toContain('data-band="0"');
    expect(html).toContain('data-band="9"');
    ["32Hz", "64Hz", "125Hz", "250Hz", "500Hz", "1kHz", "2kHz", "4kHz", "8kHz", "16kHz"].forEach(
      (label) => expect(html).toContain(`<span class="eq-band__label">${label}</span>`)
    );
  });

  it("renders preset buttons", () => {
    const html = renderPresetButtons(DEFAULT_PRESET_LABELS);
    DEFAULT_PRESET_LABELS.forEach((preset) => {
      expect(html).toContain(preset);
    });
  });

  it.each([10, 30] as const)("renders the %i-band Glass Console with expected anchors", (count) => {
    const html = renderAppLayout({
      frequencies: getEqFrequencies(count),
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
    expect(html.match(/class="eq-band__slider"/g)).toHaveLength(count);
    expect(html).toContain(`<option value="${count}" selected>`);
    expect(html).not.toContain('id="app"');
  });
});
