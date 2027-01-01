import { io } from 'socket.io-client';
import { CLIENT_CONFIG } from './config';
import type { RealtimeSocket, SocketFactory } from './types';

/**
 * Opens a real Socket.IO socket (the only place in the app that does) with auto-connect off, so
 * the client decides when to connect and can register its listeners first. It reconnects by itself.
 * @param url - Server URL, or an empty string for the page's own origin.
 * @returns The socket, seen through the small `RealtimeSocket` interface.
 */
export const createSocketIoSocket: SocketFactory = (url: string): RealtimeSocket => {
  const options = { autoConnect: false, timeout: CLIENT_CONFIG.connectTimeoutMs };
  const socket = url ? io(url, options) : io(options);
  return {
    get connected() {
      return socket.connected;
    },
    connect: () => {
      socket.connect();
    },
    disconnect: () => {
      socket.disconnect();
    },
    on: (event, listener) => {
      socket.on(event, listener);
    },
    emit: (event, payload, ack) => {
      socket.emit(event, payload, ack);
    },
  };
};
