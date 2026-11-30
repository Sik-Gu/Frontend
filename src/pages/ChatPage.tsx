import type { Client, StompSubscription } from '@stomp/stompjs';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { chatApi, postApi } from '../api/endpoints';
import type { ChatMessage, ChatRoomDetail, ChatRoomStatus, ChatRoomSummary } from '../api/types';
import ProfileModal from '../components/ProfileModal';
import { Avatar, Icon, ImageBox, StatusBadge } from '../components/ui';
import { ago, clock, won } from '../lib/format';
import { useRealtime } from '../lib/realtime';
import { useSession, useToast } from '../lib/session';

const MOBILE_QUERY = '(max-width: 720px)';

/** 폰 화면이면 true (화면 크기가 바뀌면 따라 바뀐다) */
function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return mobile;
}

/** 05 채팅 */
export default function ChatPage() {
  const { roomId: roomParam } = useParams();
  const roomId = roomParam ? Number(roomParam) : null;
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState<ChatRoomStatus>('ONGOING');
  const [rooms, setRooms] = useState<Record<ChatRoomStatus, ChatRoomSummary[]>>({ ONGOING: [], CLOSED: [] });
  // 실시간 연결은 앱 전체가 하나를 같이 쓴다 (lib/realtime)
  const { client, conn } = useRealtime();
  const mobile = useIsMobile();

  const loadRooms = useCallback(async () => {
    try {
      const [ongoing, closed] = await Promise.all([chatApi.rooms('ONGOING'), chatApi.rooms('CLOSED')]);
      setRooms({ ONGOING: ongoing, CLOSED: closed });
    } catch (e) {
      toast.error(e);
    }
  }, [toast]);

  useEffect(() => { loadRooms(); }, [loadRooms]);

  // 주소에 방 번호가 없으면 첫 방을 연다 (폰에서는 카톡처럼 목록부터 보여준다)
  useEffect(() => {
    if (mobile) return;
    if (roomId === null && rooms.ONGOING.length > 0) navigate(`/chats/${rooms.ONGOING[0].chatRoomId}`, { replace: true });
  }, [mobile, roomId, rooms.ONGOING, navigate]);

  const list = rooms[tab];

  return (
    <div className="page" style={{ paddingBottom: 28 }}>
      <div className={`chat-layout ${roomId !== null ? 'has-room' : 'no-room'}`}>
        <div className="card chat-list">
          <div style={{ padding: '20px 20px 12px' }}>
            <h2 style={{ fontSize: 20, margin: 0 }}>채팅</h2>
            <div className="row" style={{ gap: 16, marginTop: 10 }}>
              {(['ONGOING', 'CLOSED'] as const).map((s) => (
                <button key={s} className="btn btn-ghost" style={{ padding: 0, color: tab === s ? 'var(--text-strong)' : 'var(--text-muted)', fontWeight: tab === s ? 700 : 400 }}
                  onClick={() => setTab(s)}>{s === 'ONGOING' ? '진행중' : '종료됨'} {rooms[s].length}</button>
              ))}
            </div>
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {list.length === 0 && <div className="small muted" style={{ padding: 20 }}>
              {tab === 'ONGOING' ? '참여 중인 채팅방이 없어요. 공구를 열거나 참여하면 자동으로 들어가요.' : '종료된 채팅방이 없어요.'}</div>}
            {list.map((r) => (
              <Link key={r.chatRoomId} to={`/chats/${r.chatRoomId}`} className={`chat-list-item${r.chatRoomId === roomId ? ' active' : ''}`}>
                <ImageBox src={r.thumbnailUrl} label="" style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0 }} />
                <div className="grow">
                  <div className="row between">
                    <span className="strong" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name} ({r.participantCount})</span>
                    <span className="small muted" style={{ flexShrink: 0 }}>{ago(r.lastMessageAt)}</span>
                  </div>
                  <div className="row between">
                    <span className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.lastMessage ?? '아직 메시지가 없어요'}</span>
                    {r.unreadCount > 0 && <span className="unread">{r.unreadCount}</span>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
          <div className="small muted" style={{ padding: '10px 20px', borderTop: '1px solid var(--line)' }}>
            <span className="conn-dot" style={{ background: conn === 'connected' ? 'var(--ok)' : conn === 'connecting' ? 'var(--text-hint)' : 'var(--danger)' }} />실시간 연결: {conn === 'connected' ? '연결됨' : conn === 'connecting' ? '연결 중…' : '끊김 (자동 재연결 중)'}
          </div>
        </div>

        {roomId !== null && client
          ? <ChatRoom key={roomId} roomId={roomId} client={client} connected={conn === 'connected'} onActivity={loadRooms} />
          : <div className="card muted" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>채팅방을 골라 주세요</div>}
      </div>
    </div>
  );
}

/**
 * 나눔 장소 합의 칸 (주문 전, 장소가 제안됐을 때만).
 * 참여자는 채팅 화면에서 바로 동의하고, 의견이 다르면 공구 게시글에서 나가기를 고른다.
 */
function PlaceAgreementBar({ room, onChanged }: { room: ChatRoomDetail; onChanged: (r: ChatRoomDetail) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const place = room.distributionPlace;
  const beforeOrder = room.post.status === 'RECRUITING' || room.post.status === 'RECRUITED';
  if (!place || !beforeOrder || room.status === 'CLOSED') return null;

  const agree = async () => {
    setBusy(true);
    try {
      await postApi.agreePlace(room.post.postId);
      toast.ok('나눔 장소에 동의했어요');
      onChanged(await chatApi.room(room.chatRoomId));
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="place-bar">
      <Icon name="pin" size={16} />
      <div className="grow">
        <div className="small strong">나눔 장소 제안: {place.name}</div>
        <div className="small muted">동의 {place.agreedCount} / {place.memberCount}명{place.allAgreed ? ' · 모두 동의했어요' : ''}</div>
      </div>
      {room.myRole === 'HOST'
        ? <Link to={`/posts/${room.post.postId}`} className="btn btn-secondary btn-sm">장소 바꾸기</Link>
        : place.myAgreed
          ? <span className="small muted">동의함</span>
          : (
            <div className="row" style={{ gap: 6 }}>
              <Link to={`/posts/${room.post.postId}`} className="btn btn-ghost btn-sm">나가기</Link>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={agree}>동의</button>
            </div>
          )}
    </div>
  );
}

function ChatRoom({ roomId, client, connected, onActivity }: {
  roomId: number; client: Client; connected: boolean; onActivity: () => void;
}) {
  const { me } = useSession();
  const toast = useToast();
  const [room, setRoom] = useState<ChatRoomDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [profileOf, setProfileOf] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const stickBottom = useRef(true);

  const markRead = useCallback(() => { chatApi.read(roomId).then(onActivity).catch(() => undefined); }, [roomId, onActivity]);

  // 방 정보 + 최근 메시지
  useEffect(() => {
    let alive = true;
    Promise.all([chatApi.room(roomId), chatApi.messages(roomId)])
      .then(([r, page]) => {
        if (!alive) return;
        setRoom(r);
        setMessages([...page.messages].reverse()); // 서버는 최신순 → 화면은 오래된 것부터
        setCursor(page.nextCursor);
        setHasMore(page.hasNext);
        markRead();
      })
      .catch((e) => { if (alive) { setError(e.message); toast.error(e); } });
    return () => { alive = false; };
  }, [roomId, markRead, toast]);

  // 실시간 구독 (방 메시지 + 나에게만 오는 에러)
  useEffect(() => {
    if (!connected) return;
    const subs: StompSubscription[] = [];
    subs.push(client.subscribe(`/sub/chats/${roomId}`, (frame) => {
      const m = JSON.parse(frame.body) as ChatMessage;
      setMessages((prev) => (prev.some((x) => x.messageId === m.messageId) ? prev : [...prev, m]));
      markRead();
      // 안내 메시지(장소 제안·동의·주문 등)가 오면 공구 상태가 바뀐 것이라 위쪽 요약·장소 동의 칸을 새로 받는다
      if (m.type === 'SYSTEM') chatApi.room(roomId).then(setRoom).catch(() => undefined);
    }));
    subs.push(client.subscribe('/user/queue/errors', (frame) => {
      const body = JSON.parse(frame.body) as { code: string; message: string };
      toast.error(new Error(`[${body.code}] ${body.message}`));
    }));
    return () => subs.forEach((s) => { try { s.unsubscribe(); } catch { /* 이미 끊김 */ } });
  }, [client, connected, roomId, markRead, toast]);

  useLayoutEffect(() => {
    if (stickBottom.current && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages]);

  const loadOlder = async () => {
    if (!hasMore || cursor === null) return;
    const el = box.current;
    const prevHeight = el?.scrollHeight ?? 0;
    try {
      const page = await chatApi.messages(roomId, cursor);
      stickBottom.current = false;
      setMessages((prev) => [...[...page.messages].reverse(), ...prev]);
      setCursor(page.nextCursor);
      setHasMore(page.hasNext);
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - prevHeight; });
    } catch (e) {
      toast.error(e);
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    if (!connected) { toast.error(new Error('실시간 연결이 끊겨 있어요. 잠시 후 다시 보내 주세요.')); return; }
    stickBottom.current = true;
    client.publish({ destination: `/pub/chats/${roomId}/messages`, body: JSON.stringify({ type: 'TEXT', content }) });
    setText('');
  };

  if (error) return <div className="card">{error}</div>;
  if (!room) return <div className="card muted">불러오는 중…</div>;
  const closed = room.status === 'CLOSED';

  return (
    <div className="card chat-room">
      <div className="row between chat-room-head" style={{ padding: '16px 24px', borderBottom: '1px solid var(--line)' }}>
        <Link to="/chats" className="chat-back" aria-label="채팅 목록으로"><Icon name="left" size={20} /></Link>
        <div className="grow">
          <div className="strong" style={{ fontSize: 16 }}>{room.name}</div>
          <div className="small muted">참여자 {room.participantCount}명 · {room.participants.map((p, i) => (
            <span key={p.userId}>{i > 0 ? ', ' : ''}
              <button type="button" className="link-button small muted" title="프로필 보기" onClick={() => setProfileOf(p.userId)}>
                {p.nickname}{p.role === 'HOST' ? '(호스트)' : ''}</button>
            </span>
          ))}</div>
        </div>
        <Link to={`/posts/${room.post.postId}`} className="btn btn-secondary btn-sm">공구 게시글 보기</Link>
      </div>
      <div className="row" style={{ padding: '12px 24px', background: 'var(--bg)', borderBottom: '1px solid var(--surface-muted)' }}>
        <ImageBox src={room.post.thumbnailUrl} label="" style={{ width: 44, height: 44, borderRadius: 6 }} />
        <div className="grow">
          <div className="strong small">{room.post.title}</div>
          <div className="small muted">1단위 {won(room.post.unitPrice)} · {room.post.filledUnits} / {room.post.totalUnits}단위</div>
        </div>
        <StatusBadge status={room.post.status} />
      </div>
      <PlaceAgreementBar room={room} onChanged={setRoom} />

      <div className="chat-messages" ref={box} onScroll={(e) => {
        const el = e.currentTarget;
        stickBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        if (el.scrollTop === 0) loadOlder();
      }}>
        {hasMore && <button className="btn btn-ghost small" style={{ alignSelf: 'center' }} onClick={loadOlder}>이전 메시지 더 보기</button>}
        {messages.map((m) => {
          if (m.type === 'SYSTEM') return <div key={m.messageId} className="msg-system">{m.content}</div>;
          const mine = m.senderId === me?.userId;
          const body = m.type === 'IMAGE' && m.imageUrl
            ? <img src={m.imageUrl} alt="" style={{ maxWidth: 220, borderRadius: 10 }} />
            : <div className="bubble">{m.content}</div>;
          return mine ? (
            <div key={m.messageId} className="msg-mine">{body}<span className="small muted">{clock(m.sentAt)}</span></div>
          ) : (
            <div key={m.messageId} className="msg-other">
              <button type="button" className="link-button" title="프로필 보기" onClick={() => m.senderId && setProfileOf(m.senderId)}>
                <Avatar name={m.senderNickname} size="sm" /></button>
              <div className="stack" style={{ gap: 4 }}>
                <button type="button" className="link-button small muted" onClick={() => m.senderId && setProfileOf(m.senderId)}>{m.senderNickname}</button>
                <div className="row" style={{ alignItems: 'flex-end', gap: 6 }}>{body}<span className="small muted">{clock(m.sentAt)}</span></div>
              </div>
            </div>
          );
        })}
      </div>

      <form className="row" style={{ padding: '14px 24px', borderTop: '1px solid var(--surface-muted)' }} onSubmit={send}>
        <input className="input" style={{ borderRadius: 999, background: 'var(--surface-muted)', border: 0 }}
          placeholder={closed ? '종료된 채팅방이에요 (읽기 전용)' : '메시지를 입력하세요'} value={text} maxLength={1000}
          disabled={closed} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" disabled={closed || !text.trim()}>전송</button>
      </form>

      {profileOf !== null && (
        <ProfileModal userId={profileOf} onClose={() => setProfileOf(null)}
          role={room.participants.find((p) => p.userId === profileOf)?.role}
          post={{ postId: room.post.postId, title: room.post.title, thumbnailUrl: room.post.thumbnailUrl, chatRoomId: room.chatRoomId }} />
      )}
    </div>
  );
}
