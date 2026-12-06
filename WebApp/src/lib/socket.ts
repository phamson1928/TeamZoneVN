import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '@/lib/api';

let socketInstance: Socket | null = null;

function resolveChatNamespaceUrl(): string {
  const fromEnv = import.meta.env.VITE_SOCKET_URL?.trim().replace(/\/$/, '');
  if (fromEnv) return `${fromEnv}/chat`;
  if (API_BASE_URL === '/api') return '/chat';
  return `${API_BASE_URL}/chat`;
}

export function getSocket(token: string): Socket {
  if (socketInstance) {
    socketInstance.auth = { token };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(resolveChatNamespaceUrl(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  return socketInstance;
}

export function getExistingSocket(): Socket | null {
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
}
