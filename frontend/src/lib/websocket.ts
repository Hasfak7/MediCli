import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:8080/ws';

export function createStompClient(onConnect?: () => void, onError?: (err: any) => void): Client {
  const client = new Client({
    webSocketFactory: () => new SockJS(WS_URL),
    reconnectDelay: 5000, // Reconnect automatically after network drop
    heartbeatIncoming: 4000,
    heartbeatOutgoing: 4000,
    debug: () => {}, // silent debug
  });

  if (onConnect) {
    client.onConnect = onConnect;
  }
  if (onError) {
    client.onStompError = onError;
    client.onWebSocketError = onError;
  }

  return client;
}

