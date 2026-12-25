const { contextBridge, webUtils } = require('electron');
contextBridge.exposeInMainWorld('desk', { pathOf: (f) => webUtils.getPathForFile(f) }); // 拖进来的文件在哪
