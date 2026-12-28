import { contextBridge, ipcRenderer } from "electron";
import type { AudioState } from "../shared/appConfig";
import type { EqSettings } from "../shared/eqSettings";

const api = {
  platform: process.platform as string,
  eqSettings: {
    get: (): Promise<EqSettings> => ipcRenderer.invoke("eq-settings:get"),
    set: (settings: EqSettings): Promise<void> => ipcRenderer.invoke("eq-settings:set", settings)
  },
  setAudioState: (state: AudioState) => ipcRenderer.send("audio-state", state),
  showWindow: () => ipcRenderer.send("show-window"),
  onUpdateReady: (listener: (version: string) => void) => {
    ipcRenderer.on("update-ready", (_event, version: string) => listener(version));
  },
  installUpdate: () => ipcRenderer.send("install-update")
};

export type RalphApi = typeof api;

contextBridge.exposeInMainWorld("ralph", api);
