import { io, Socket } from 'socket.io-client';
import { BASE_URL } from '../api/client';

let sharedSocket: Socket | null = null;
let sharedToken: string | null = null;

export function getSharedSocket(token: string): Socket {
  if (sharedSocket && sharedToken === token) {
    if (!sharedSocket.connected) {
      sharedSocket.connect();
    }
    return sharedSocket;
  }

  if (sharedSocket) {
    sharedSocket.removeAllListeners();
    sharedSocket.disconnect();
  }

  sharedToken = token;
  sharedSocket = io(`${BASE_URL}/chat`, {
    auth: { token: `Bearer ${token}` },
    transports: ['websocket', 'polling'],
  });

  return sharedSocket;
}

export function disconnectSharedSocket(): void {
  if (sharedSocket) {
    sharedSocket.removeAllListeners();
    sharedSocket.disconnect();
    sharedSocket = null;
    sharedToken = null;
  }
}
