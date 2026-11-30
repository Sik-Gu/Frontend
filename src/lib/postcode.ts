/**
 * 다음(카카오) 우편번호 서비스. 키 없이 도로명·지번 주소와 우편번호를 검색한다.
 * https://postcode.map.daum.net/guide
 */
const SCRIPT_URL = 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

export interface PostcodeResult {
  zonecode: string;       // 우편번호 (5자리)
  roadAddress: string;    // 도로명 주소
  jibunAddress: string;   // 지번 주소
  autoJibunAddress: string;
  sido: string;           // 시·도
  sigungu: string;        // 시·군·구
  bname: string;          // 법정동·법정리
  buildingName: string;
}

interface PostcodeCtor {
  new (opts: { oncomplete: (data: PostcodeResult) => void; width?: string; height?: string }): { embed: (el: HTMLElement) => void };
}

declare global {
  interface Window { daum?: { Postcode: PostcodeCtor }; }
}

let loading: Promise<PostcodeCtor> | null = null;

export function loadPostcode(): Promise<PostcodeCtor> {
  if (window.daum?.Postcode) return Promise.resolve(window.daum.Postcode);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.onload = () => (window.daum?.Postcode ? resolve(window.daum.Postcode) : reject(new Error('주소 검색을 불러오지 못했어요.')));
      script.onerror = () => { loading = null; reject(new Error('주소 검색을 불러오지 못했어요. 네트워크를 확인해 주세요.')); };
      document.head.appendChild(script);
    });
  }
  return loading;
}
