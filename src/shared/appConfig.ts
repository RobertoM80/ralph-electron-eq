export const MAIN_WINDOW_DEFAULTS = {
  width: 1180,
  height: 780,
  minWidth: 960,
  minHeight: 640
} as const;

/** What the tray menu needs to know about the window. */
export interface AudioState {
  running: boolean;
  bypassed: boolean;
}
