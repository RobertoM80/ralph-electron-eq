/** @jest-environment node */
import { EventEmitter } from "node:events";

type MenuItem = { label?: string; checked?: boolean; click?: () => void };

const mockApp = Object.assign(new EventEmitter(), {
  isPackaged: true,
  requestSingleInstanceLock: jest.fn(() => true),
  setAppUserModelId: jest.fn(),
  whenReady: () => Promise.resolve(),
  quit: jest.fn()
});
const mockIpc = Object.assign(new EventEmitter(), { handle: jest.fn() });
const mockUpdater = Object.assign(new EventEmitter(), {
  checkForUpdates: jest.fn(async () => null),
  quitAndInstall: jest.fn()
});
const mockWindows: MockWindow[] = [];
class MockWindow extends EventEmitter {
  webContents = Object.assign(new EventEmitter(), {
    send: jest.fn(),
    executeJavaScript: jest.fn(async () => undefined)
  });
  hide = jest.fn();
  show = jest.fn();
  focus = jest.fn();
  restore = jest.fn();
  isMinimized = () => false;
  loadFile = jest.fn();
  constructor() {
    super();
    mockWindows.push(this);
  }
}
let mockMenu: MenuItem[] = [];
const mockBalloon = jest.fn();
class MockTray extends EventEmitter {
  setToolTip = jest.fn();
  displayBalloon = mockBalloon;
  setContextMenu = (items: MenuItem[]) => (mockMenu = items);
}
const mockStored: Record<string, unknown> = {};

jest.mock("electron", () => ({
  app: mockApp,
  BrowserWindow: MockWindow,
  desktopCapturer: { getSources: jest.fn(async () => []) },
  ipcMain: mockIpc,
  Menu: { buildFromTemplate: (items: MenuItem[]) => items },
  session: { defaultSession: { setDisplayMediaRequestHandler: jest.fn() } },
  Tray: MockTray
}));
jest.mock("electron-updater", () => ({ autoUpdater: mockUpdater }));
jest.mock(
  "electron-store",
  () =>
    class {
      get = (key: string) => mockStored[key];
      set = (key: string, value: unknown) => (mockStored[key] = value);
    }
);

const item = (label: string) => mockMenu.find((entry) => entry.label?.startsWith(label));
const close = () => {
  const event = { preventDefault: jest.fn() };
  mockWindows[0].emit("close", event);
  return event.preventDefault;
};

describe("main process", () => {
  beforeAll(async () => {
    jest.useFakeTimers();
    await import("../src/main/main");
    await Promise.resolve();
  });
  afterAll(() => jest.useRealTimers());

  it("lets the window close when nothing is playing", () => {
    expect(close()).not.toHaveBeenCalled();
    expect(mockWindows[0].hide).not.toHaveBeenCalled();
  });

  it("keeps playing in the tray when the window is closed, and explains it once", () => {
    mockIpc.emit("audio-state", {}, { running: true, bypassed: false });
    expect(close()).toHaveBeenCalled();
    close();
    expect(mockWindows[0].hide).toHaveBeenCalledTimes(2);
    expect(mockBalloon).toHaveBeenCalledTimes(1);
  });

  it("reflects and controls the sound from the tray", () => {
    mockIpc.emit("audio-state", {}, { running: true, bypassed: true });
    expect(item("Stop sound")).toBeDefined();
    expect(item("Bypass")!.checked).toBe(true);
    item("Bypass")!.click!();
    expect(mockWindows[0].webContents.executeJavaScript).toHaveBeenLastCalledWith(
      expect.stringContaining("bypass-toggle"),
      true
    );
  });

  it("opens the running copy instead of a second one", () => {
    mockWindows[0].show.mockClear();
    mockApp.emit("second-instance");
    expect(mockWindows[0].show).toHaveBeenCalled();
    expect(mockWindows).toHaveLength(1);
  });

  it("offers a downloaded update and survives a failed check", () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(mockUpdater.checkForUpdates).toHaveBeenCalledTimes(1);
    mockUpdater.emit("error", new Error("offline"));
    expect(item("Restart")).toBeUndefined();

    mockUpdater.emit("update-downloaded", { version: "0.3.0" });
    expect(mockWindows[0].webContents.send).toHaveBeenCalledWith("update-ready", "0.3.0");
    item("Restart to update to 0.3.0")!.click!();
    expect(mockUpdater.quitAndInstall).toHaveBeenCalledWith(true, true);
  });

  it("really quits when asked to, even while playing", () => {
    mockApp.emit("before-quit");
    expect(close()).not.toHaveBeenCalled();
  });
});
