import { app, BrowserWindow, ipcMain, session } from "electron";
import path from "node:path";
import Store from "electron-store";
import { MAIN_WINDOW_DEFAULTS } from "../shared/appConfig";
import { DEFAULT_EQ_SETTINGS, EQ_SETTINGS_STORE_KEY, type EqSettings } from "../shared/eqSettings";

type EqStoreShape = {
  [EQ_SETTINGS_STORE_KEY]: EqSettings;
};

const store = new Store<EqStoreShape>({
  defaults: {
    [EQ_SETTINGS_STORE_KEY]: DEFAULT_EQ_SETTINGS
  }
});

const createMainWindow = () => {
  const mainWindow = new BrowserWindow({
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

  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
};

app.whenReady().then(() => {
  ipcMain.handle("eq-settings:get", () => {
    return store.get(EQ_SETTINGS_STORE_KEY);
  });

  ipcMain.handle("eq-settings:set", (_event, settings: EqSettings) => {
    store.set(EQ_SETTINGS_STORE_KEY, settings);
  });

  // "Computer sound": capture what Windows plays and mute the original, so only our version is heard.
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    if (request.frame) {
      callback({ video: request.frame, audio: "loopbackWithMute" });
    } else {
      callback({});
    }
  });

  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
