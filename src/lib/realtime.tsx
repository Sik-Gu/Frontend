import { Client } from '@stomp/stompjs';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { forceLogout, tokens } from '../api/client';
import type { NotificationItem } from '../api/types';
import { useSession, useToast } from './session';

/**
 * 실시간 연결(STOMP over WebSocket)을 앱 전체에서 하나만 둔다.
 *
 * - 채팅 화면은 이 연결로 방 메시지를 구독한다
 * - 어느 화면에 있든 새 알림(/user/queue/notifications)을 받아 토스트로 띄우고 종 아이콘 숫자를 올린다
 * - 관리자가 계정을 정지하면(/user/queue/account) 새로고침 없이 바로 로그아웃한다
 */
export type Conn = 'connecting' | 'connected' | 'disconnected';

interface Realtime { client: Client | null; conn: Conn; }
const RealtimeContext = createContext<Realtime>({ client: null, conn: 'disconnected' });

/** 새 알림이 오면 window 에 이 이벤트를 보낸다 (detail: NotificationItem). 종 아이콘이 받는다 */
export const NOTIFICATION_EVENT = 'sikgu:notification';

function brokerUrl(): string {
  // 배포 환경에서는 Vercel 이 WebSocket 을 넘겨주지 못하므로 VITE_WS_URL(예: wss://api.example.com/ws-stomp)로 직접 연결
  return import.meta.env.VITE_WS_URL ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws-stomp`;
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const toast = useToast();
  const [client, setClient] = useState<Client | null>(null);
  const [conn, setConn] = useState<Conn>('disconnected');
  const userId = me?.userId ?? null;

  useEffect(() => {
    if (userId === null) return; // 로그인 전에는 연결하지 않는다
    const c = new Client({
      brokerURL: brokerUrl(),
      reconnectDelay: 3000,
      beforeConnect: async () => { c.connectHeaders = { Authorization: `Bearer ${tokens.access ?? ''}` }; },
      onConnect: () => {
        setConn('connected');
        c.subscribe('/user/queue/notifications', (frame) => {
          const item = JSON.parse(frame.body) as NotificationItem;
          toast.ok(item.message);
          window.dispatchEvent(new CustomEvent<NotificationItem>(NOTIFICATION_EVENT, { detail: item }));
        });
        c.subscribe('/user/queue/account', (frame) => {
          const body = JSON.parse(frame.body) as { type: string; message: string };
          if (body.type === 'SUSPENDED') forceLogout(body.message);
        });
      },
      onWebSocketClose: () => setConn('disconnected'),
      onStompError: (frame) => {
        const message = frame.headers.message ?? '';
        // 연결 단계에서 정지된 계정으로 확인되면 바로 로그아웃
        if (message.startsWith('AUTH4031')) { forceLogout('이용이 정지된 계정입니다.'); return; }
        toast.error(new Error(`실시간 서버 오류: ${message}`));
      },
    });
    setConn('connecting');
    c.activate();
    setClient(c);
    return () => {
      c.deactivate();
      setClient(null);
      setConn('disconnected');
    };
  }, [userId, toast]);

  const value = useMemo(() => ({ client, conn }), [client, conn]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): Realtime {
  return useContext(RealtimeContext);
}
