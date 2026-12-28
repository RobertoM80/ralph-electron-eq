import { contextBridge, ipcRenderer } from "electron";
import type { EqSettings } from "../shared/eqSettings";

contextBridge.exposeInMainWorld("ralph", {
  platform: process.platform,
  eqSettings: {
    get: (): Promise<EqSettings> => ipcRenderer.invoke("eq-settings:get"),
    set: (settings: EqSettings): Promise<void> => ipcRenderer.invoke("eq-settings:set", settings)
  }
});
