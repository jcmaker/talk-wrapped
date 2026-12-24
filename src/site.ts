/** 주소의 단일 원천은 빌드 값 VITE_SITE_URL 하나다. 기본값은 vite.config.ts에서 정한다. */
export const SITE_HOST = new URL(import.meta.env.VITE_HOME_URL).host
/** 값을 주지 않으면 지금 열린 주소로 링크를 만든다. 도메인을 연결하기 전에도 링크가 열린다. */
export const shareOrigin = () => import.meta.env.VITE_SITE_URL || location.origin
