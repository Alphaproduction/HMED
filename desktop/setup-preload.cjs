'use strict';

/**
 * Preload étroit de la fenêtre de première configuration.
 * Un seul canal IPC, aucune API Node, aucun jeton, aucun secret.
 */

const { contextBridge, ipcRenderer } = require('electron');

function normalizePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { password: '', confirmation: '' };
  }
  return {
    password: typeof payload.password === 'string' ? payload.password : '',
    confirmation: typeof payload.confirmation === 'string' ? payload.confirmation : '',
  };
}

contextBridge.exposeInMainWorld('hmedSetup', Object.freeze({
  provisionAdmin: (payload) => ipcRenderer.invoke('hmed:setup:provision-admin', normalizePayload(payload)),
}));
