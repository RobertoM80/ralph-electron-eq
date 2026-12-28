import { app, BrowserWindow, desktopCapturer, ipcMain, Menu, session, Tray } from "electron";
import path from "node:path";
import Store from "electron-store";
import { autoUpdater } from "electron-updater";
import { MAIN_WINDOW_DEFAULTS, type AudioState } from "../shared/appConfig";
import { DEFAULT_EQ_SETTINGS, EQ_SETTINGS_STORE_KEY, type EqSettings } from "../shared/eqSettings";

const UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1000;

type StoreShape = {
  [EQ_SETTINGS_STORE_KEY]: EqSettings;
  trayHintShown: boolean;
};

const store = new Store<StoreShape>({
  defaults: {
    [EQ_SETTINGS_STORE_KEY]: DEFAULT_EQ_SETTINGS,
    trayHintShown: false
  }
});

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let audio: AudioState = { running: false, bypassed: false };
let isQuitting = false;
let updateVersion: string | null = null;

const showWindow = () => {
  if (!mainWindow) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
};

/**
 * The tray works the window's own controls, so both always do the same thing. Running it as a user
 * gesture matters: Windows sound capture refuses to start without one.
 */
const press = (controlId: string) => {
  mainWindow?.webContents
    .executeJavaScript(`document.getElementById(${JSON.stringify(controlId)}).click()`, true)
    .catch((error) => console.error(`Could not press ${controlId}.`, error));
};

const installUpdate = () => autoUpdater.quitAndInstall(true, true);

const renderTray = () => {
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open TintEQ", click: showWindow },
      { type: "separator" },
      {
        label: audio.running ? "Stop sound" : "Start sound",
        click: () => press("start-audio")
      },
      {
        label: "Bypass",
        type: "checkbox",
        checked: audio.bypassed,
        click: () => press("bypass-toggle")
      },
      { type: "separator" },
      ...(updateVersion
        ? [{ label: `Restart to update to ${updateVersion}`, click: installUpdate }]
        : []),
      { label: "Quit", click: () => app.quit() }
    ])
  );
};

const createTray = () => {
  tray = new Tray(path.join(__dirname, "tray.png"));
  tray.setToolTip("TintEQ");
  tray.on("click", showWindow);
  renderTray();
};

const announceUpdate = () => {
  if (updateVersion) {
    mainWindow?.webContents.send("update-ready", updateVersion);
  }
};

const createMainWindow = () => {
  const window = new BrowserWindow({
    width: MAIN_WINDOW_DEFAULTS.width,
    height: MAIN_WINDOW_DEFAULTS.height,
    minWidth: MAIN_WINDOW_DEFAULTS.minWidth,
    minHeight: MAIN_WINDOW_DEFAULTS.minHeight,
    backgroundColor: "#12252d",
    // The page draws its own top bar; Windows only adds its three buttons on top of it.
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#12252d", symbolColor: "#eaf3f1", height: 51 },
    webPreferences: {
      preload: path.join(__dirname, "preload.js")
    }
  });
  mainWindow = window;

  // Closing the window keeps the sound going in the tray. With nothing playing, it quits.
  window.on("close", (event) => {
    if (isQuitting || !audio.running) {
      return;
    }
    event.preventDefault();
    window.hide();
    if (!store.get("trayHintShown")) {
      store.set("trayHintShown", true);
      tray?.displayBalloon({
        title: "TintEQ is still running",
        content: "Your sound stays equalized. Open or quit TintEQ from its icon near the clock."
      });
    }
  });
  window.on("closed", () => {
    mainWindow = null;
    audio = { ...audio, running: false };
    renderTray();
  });
  window.webContents.on("did-finish-load", announceUpdate);

  window.loadFile(path.join(__dirname, "renderer", "index.html"));
};

const startUpdates = () => {
  autoUpdater.on("error", (error) => console.error("Update check failed.", error));
  autoUpdater.on("update-downloaded", ({ version }) => {
    updateVersion = version;
    renderTray();
    announceUpdate();
  });
  // Downloads by itself; installs when the person restarts or next quits. Errors go to the handler.
  const check = () => void autoUpdater.checkForUpdates().catch(() => undefined);
  check();
  setInterval(check, UPDATE_INTERVAL_MS);
};

const start = () => {
  ipcMain.handle("eq-settings:get", () => {
    return store.get(EQ_SETTINGS_STORE_KEY);
  });

  ipcMain.handle("eq-settings:set", (_event, settings: EqSettings) => {
    store.set(EQ_SETTINGS_STORE_KEY, settings);
  });

  ipcMain.on("audio-state", (_event, state: AudioState) => {
    audio = state;
    renderTray();
  });

  ipcMain.on("show-window", showWindow);
  ipcMain.on("install-update", installUpdate);

  // "Computer sound": capture what Windows plays and mute the original, so only our version is heard.
  // The API insists on a picture too, which the page drops at once. It has to be the screen: our own
  // window draws nothing while it is hidden in the tray, and the request would wait forever.
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const [screen] = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 0, height: 0 }
      });
      callback({ video: screen, audio: "loopbackWithMute" });
    } catch (error) {
      console.error("Could not capture the computer sound.", error);
      callback({});
    }
  });

  createTray();
  createMainWindow();
  if (app.isPackaged) {
    startUpdates();
  }

  app.on("activate", showWindow);
};

// Two copies would equalize each other and overwrite each other's settings.
if (app.requestSingleInstanceLock()) {
  // This id and the "name" in package.json keep the app's first name on purpose: installed copies
  // update in place and find their settings only while both stay the same.
  app.setAppUserModelId("com.robertom80.ralph-eq");
  app.on("second-instance", showWindow);
  app.on("before-quit", () => {
    isQuitting = true;
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
  app.whenReady().then(start);
} else {
  app.quit();
}
