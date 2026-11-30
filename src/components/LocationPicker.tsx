import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { locationApi, userApi } from '../api/endpoints';
import type { LocationLookup } from '../api/types';
import { loadPostcode, type PostcodeResult } from '../lib/postcode';
import { useSession, useToast } from '../lib/session';
import { Icon, Modal } from './ui';

/** 처음 지도 위치 (동네를 아직 정하지 않았을 때): 서울시청 */
const DEFAULT_CENTER: [number, number] = [37.5666, 126.9784];
const ZOOM = 17;

const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

/**
 * 집 위치 설정 — 가입 3단계, 홈 '변경', 마이페이지에서 쓴다. (배민·카카오T처럼 지도에서 고른다)
 *
 * - 지도를 움직이면 가운데 핀 위치가 내 위치가 된다
 * - '주소 검색'으로 도로명·지번·우편번호를 찾으면 그 위치로 지도가 옮겨간다
 * - '현재 위치'는 브라우저 GPS 로 옮긴다
 * - 핀 위치의 동 이름·도로명 주소·우편번호를 백엔드(GET /api/locations/dong)가 찾아 보여준다
 *
 * 저장하는 것은 좌표와 동 이름뿐이다. 도로명 주소·우편번호는 확인용으로만 보여주고, 다른 사람에게는 동 이름만 보인다.
 */
export default function LocationPicker({ onDone, submitLabel = '이 위치로 설정' }: {
  onDone?: () => void; submitLabel?: string;
}) {
  const { me, refresh } = useSession();
  const toast = useToast();
  const current = me?.location;
  const mapBox = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() =>
    current ? { lat: current.latitude, lng: current.longitude } : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] });
  const [place, setPlace] = useState<LocationLookup | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moved, setMoved] = useState(!!current);

  // 지도 만들기 (한 번만)
  useEffect(() => {
    if (!mapBox.current || map.current) return;
    const m = L.map(mapBox.current, { zoomControl: true, attributionControl: true })
      .setView([center.lat, center.lng], current ? ZOOM : 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.on('moveend', () => {
      const c = m.getCenter();
      setCenter({ lat: round6(c.lat), lng: round6(c.lng) });
    });
    m.on('dragstart', () => setMoved(true));
    map.current = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 핀 위치가 멈추면(0.6초) 동 이름·주소를 찾는다
  useEffect(() => {
    if (!moved) return; // 아직 위치를 고르지 않았으면(처음 서울시청) 찾지 않는다
    let alive = true;
    setLookupError(null);
    const timer = setTimeout(() => {
      setLooking(true);
      locationApi.lookupDong(center.lat, center.lng)
        .then((r) => { if (alive) setPlace(r); })
        .catch((e) => { if (alive) { setPlace(null); setLookupError(e instanceof Error ? e.message : String(e)); } })
        .finally(() => { if (alive) setLooking(false); });
    }, 600);
    return () => { alive = false; clearTimeout(timer); };
  }, [center.lat, center.lng, moved]);

  const moveTo = useCallback((lat: number, lng: number) => {
    setMoved(true);
    map.current?.setView([lat, lng], ZOOM);
  }, []);

  const useGps = () => {
    if (!navigator.geolocation) { toast.error(new Error('이 브라우저는 위치 기능을 지원하지 않아요')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => moveTo(p.coords.latitude, p.coords.longitude),
      () => toast.error(new Error('위치 권한이 없어 현재 위치를 가져오지 못했어요. 주소 검색을 이용해 주세요.')),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  /** 우편번호 검색에서 고른 주소로 지도를 옮긴다. 도로명 → 지번 → 동 순서로 찾아본다 */
  const onAddress = async (data: PostcodeResult) => {
    setSearchOpen(false);
    const queries = [data.roadAddress, data.jibunAddress || data.autoJibunAddress, `${data.sido} ${data.sigungu} ${data.bname}`]
      .filter((q) => q && q.trim());
    for (const q of queries) {
      try {
        const r = await locationApi.searchAddress(q);
        moveTo(r.latitude, r.longitude);
        if (q !== data.roadAddress) toast.ok('정확한 건물 위치를 못 찾아 근처로 옮겼어요. 지도를 움직여 핀을 맞춰 주세요.');
        return;
      } catch { /* 다음 방법으로 */ }
    }
    toast.error(new Error('주소의 위치를 찾지 못했어요. 지도를 직접 움직여 위치를 맞춰 주세요.'));
  };

  const resolved = place !== null && !looking && place.latitude === center.lat && place.longitude === center.lng;

  const submit = async () => {
    if (!resolved || !place) return;
    setBusy(true);
    try {
      await userApi.setLocation(place.dongName, place.latitude, place.longitude);
      await refresh(); // 내 위치가 바뀌면 홈 목록이 새 동네 기준으로 다시 불러온다
      toast.ok(`동네를 ${place.dongName}(으)로 설정했어요`);
      onDone?.();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const status = !moved ? '지도를 움직이거나 주소 검색·현재 위치로 집 위치를 골라 주세요'
    : looking || (!resolved && !lookupError) ? '위치를 확인하는 중…'
      : lookupError ?? '';

  return (
    <div className="stack">
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-secondary grow" onClick={() => setSearchOpen(true)}>
          <Icon name="search" /> 주소 검색 (도로명·우편번호)</button>
        <button type="button" className="btn btn-secondary" onClick={useGps}><Icon name="pin" /> 현재 위치</button>
      </div>

      <div className="loc-map-wrap">
        <div ref={mapBox} className="loc-map" role="application" aria-label="집 위치 지도. 지도를 움직이면 가운데 핀이 내 위치가 됩니다" />
        {/* 지도 가운데 고정 핀: 지도를 움직여 위치를 맞춘다 */}
        <div className="loc-pin" aria-hidden="true"><Icon name="pin" size={36} filled /></div>
      </div>

      <div className="loc-result" aria-live="polite">
        {resolved && place ? (
          <>
            <div className="strong">{place.dongName}</div>
            <div className="small muted">
              {place.roadAddress ?? '도로명 주소 없음'}{place.postcode ? ` · 우편번호 ${place.postcode}` : ''}
            </div>
          </>
        ) : <div className={`small ${lookupError ? 'error-text' : 'muted'}`}>{status}</div>}
      </div>

      <p className="hint" style={{ margin: 0 }}>
        다른 사람에게는 동 이름과 거리(500m·1km)만 보여요. 주소는 확인용으로만 쓰고 저장하지 않아요.
      </p>
      <button type="button" className="btn btn-primary" disabled={busy || !resolved} onClick={submit}>{submitLabel}</button>

      {searchOpen && <AddressSearchModal onClose={() => setSearchOpen(false)} onSelect={onAddress} />}
    </div>
  );
}

/** 다음 우편번호 검색을 모달 안에 띄운다 */
function AddressSearchModal({ onClose, onSelect }: { onClose: () => void; onSelect: (d: PostcodeResult) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  // 부모가 다시 그려져도 검색창을 새로 만들지 않도록 최신 콜백만 ref 로 들고 있는다
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    let alive = true;
    loadPostcode()
      .then((Postcode) => {
        if (!alive || !box.current) return;
        new Postcode({ oncomplete: (d) => select.current(d), width: '100%', height: '100%' }).embed(box.current);
      })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);

  return (
    <Modal title="주소 검색" onClose={onClose}>
      {error ? <p className="error-text">{error}</p> : <div ref={box} className="postcode-box" />}
    </Modal>
  );
}
