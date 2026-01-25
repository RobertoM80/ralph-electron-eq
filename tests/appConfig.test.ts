import { MAIN_WINDOW_DEFAULTS } from "../src/shared/appConfig";

describe("MAIN_WINDOW_DEFAULTS", () => {
  it("defines sensible window dimensions", () => {
    expect(MAIN_WINDOW_DEFAULTS.width).toBeGreaterThan(0);
    expect(MAIN_WINDOW_DEFAULTS.height).toBeGreaterThan(0);
    expect(MAIN_WINDOW_DEFAULTS.minWidth).toBeGreaterThan(0);
    expect(MAIN_WINDOW_DEFAULTS.minHeight).toBeGreaterThan(0);
  });

  it("ensures the default size is not smaller than minimums", () => {
    expect(MAIN_WINDOW_DEFAULTS.width).toBeGreaterThanOrEqual(
      MAIN_WINDOW_DEFAULTS.minWidth
    );
    expect(MAIN_WINDOW_DEFAULTS.height).toBeGreaterThanOrEqual(
      MAIN_WINDOW_DEFAULTS.minHeight
    );
  });
});
