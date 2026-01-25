import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("ralph", {
  version: "0.1.0"
});
