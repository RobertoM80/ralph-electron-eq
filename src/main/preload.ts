import { contextBridge, ipcRenderer } from "electron";
import type { EqSettings } from "../shared/eqSettings";

contextBridge.exposeInMainWorld("ralph", {
  version: "0.1.0",
  eqSettings: {
    get: (): Promise<EqSettings> => ipcRenderer.invoke("eq-settings:get"),
    set: (settings: EqSettings): Promise<void> => ipcRenderer.invoke("eq-settings:set", settings)
  }
});
