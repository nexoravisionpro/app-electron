const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('cpDocuments',Object.freeze({savePdf:data=>ipcRenderer.invoke('cp:save-business-pdf',data)}));
contextBridge.exposeInMainWorld('cpRoutes',Object.freeze({gps:data=>ipcRenderer.invoke('cp:gps',data),open:url=>ipcRenderer.invoke('cp:external',url)}));
