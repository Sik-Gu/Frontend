import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

/** 한 번 본 사람은 랜딩의 '시작하기'에서 바로 로그인으로 간다 */
export const INTRO_SEEN_KEY = 'sikgu.introSeen';

export function hasSeenIntro(): boolean {
  try { return localStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch { return false; }
}

function markSeen() {
  try { localStorage.setItem(INTRO_SEEN_KEY, '1'); } catch { /* 저장 못 하면 다음에 또 보여준다 */ }
}

const STEPS = [
  {
    title: '우리 동네 이웃과\n대용량을 나눠 사요',
    body: '코스트코 생수 24병처럼 혼자 사기엔 많은 상품을, 500m·1km 안의 이웃과 단위로 나눠요. 같은 대학교 메일로 인증한 사람만 참여해요.',
    example: '생수 2L × 24개 29,040원 → 4병씩 6명이 1단위 4,840원',
  },
  {
    title: '참여하면 포인트로\n바로 결제돼요',
    body: '포인트를 충전해 두고 원하는 만큼 단위를 골라 참여해요. 결제한 포인트는 공구가 끝날 때까지 안전하게 보관되고, 모집이 안 되면 자동으로 돌려받아요.',
    example: '모집 기간 7일 · 인원이 안 차면 전액 자동 환급',
  },
  {
    title: '채팅으로 장소를 정하고\n받으면 끝!',
    body: '공구마다 채팅방이 자동으로 열려요. 호스트가 나눔 장소를 제안하면 채팅에서 바로 동의하고, 물건을 받은 뒤 ‘받았어요’를 누르면 정산돼요.',
    example: '장소 동의 → 영수증 등록 → 나눔 → 받았어요 → 정산',
  },
];

/** 00-A 서비스 소개: 랜딩 '시작하기' → 소개 3장 → 로그인 */
export default function IntroPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  const s = STEPS[step];

  const finish = () => {
    markSeen();
    navigate('/login');
  };

  return (
    <div className="landing intro">
      <img className="landing-mark" src="/logo-mark.svg" alt="" aria-hidden="true" />
      <header className="landing-header row between">
        <Link to="/"><img className="landing-wordmark" src="/logo-wordmark.svg" alt="Sik-Gu 처음 화면으로" /></Link>
        <button type="button" className="btn btn-ghost" onClick={finish}>건너뛰기</button>
      </header>

      <main className="landing-hero intro-hero" aria-live="polite">
        <span className="intro-step">{step + 1} / {STEPS.length}</span>
        <h1 className="intro-title">{s.title.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</h1>
        <p className="intro-body">{s.body}</p>
        <div className="intro-example">{s.example}</div>

        <div className="intro-dots" role="tablist" aria-label="소개 단계">
          {STEPS.map((_, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === step} aria-label={`${i + 1}번째 소개`}
              className={`intro-dot${i === step ? ' on' : ''}`} onClick={() => setStep(i)} />
          ))}
        </div>
        <div className="row intro-actions">
          {step > 0 && <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>이전</button>}
          <button type="button" className="landing-start" onClick={last ? finish : () => setStep(step + 1)}>
            {last ? '로그인하고 시작하기' : '다음'}
          </button>
        </div>
        {last && <p className="small muted" style={{ margin: 0 }}>처음이라면 로그인 화면에서 회원가입을 눌러 주세요.</p>}
      </main>
    </div>
  );
}
