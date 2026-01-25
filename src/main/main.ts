import { app, BrowserWindow, ipcMain } from "electron";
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
    backgroundColor: "#121212",
    webPreferences: {
      preload: path.join(__dirname, "preload.js")
    }
  });

  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
};

app.whenReady().then(() => {
  createMainWindow();

  ipcMain.handle("eq-settings:get", () => {
    return store.get(EQ_SETTINGS_STORE_KEY);
  });

  ipcMain.handle("eq-settings:set", (_event, settings: EqSettings) => {
    store.set(EQ_SETTINGS_STORE_KEY, settings);
  });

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
