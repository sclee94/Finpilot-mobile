import type { ApiResponse, FollowDetail, FollowSummary, FollowVolBasis, RankingMarket, RankingMetric, RankingPeriod, RankingResult, RecommendSymbol, SymbolUniverse } from '../types';
import { apiClient } from './apiClient';

/** 실전투자 탭 종목 선택 카테고리 (하드코딩 대신 DB 기반) */
export const SYMBOL_CATEGORIES = [
  { value: 'KOSPI200',  label: '코스피200' },
  { value: 'KOSDAQ150', label: '코스닥' },
  { value: 'NASDAQ100', label: '나스닥100' },
] as const;

export type SymbolCategory = typeof SYMBOL_CATEGORIES[number]['value'];

/** 카테고리별 종목 목록 (현재가 내림차순) - GET /api/symbols/list?category=... */
export const getSymbolsByCategory = (category: SymbolCategory) =>
  apiClient.get<ApiResponse<SymbolUniverse[]>>(`/symbols/list?category=${category}`);

/** 추천 예상 강도 → 표시 라벨 + 추천세션 매수조건 완화율(서버 RecommendBuyRelaxer와 동일, 미전송=약) */
const STRENGTH_INFO: Record<string, { label: string; relaxPct: number }> = {
  WEAK:        { label: '약',     relaxPct: 0 },
  MEDIUM:      { label: '중',     relaxPct: 25 },
  STRONG:      { label: '강',     relaxPct: 50 },
  VERY_STRONG: { label: '매우강', relaxPct: 75 },
};
export const recommendStrengthInfo = (strength: string | null | undefined) =>
  STRENGTH_INFO[strength ?? 'WEAK'] ?? STRENGTH_INFO.WEAK;

/** 기간(KST, YYYY-MM-DD) 뉴스브리핑 추천 종목 - GET /api/recommend/symbols?from=&to= (날짜순, 추천종목 기간 백테스트 미리보기) */
export const getRecommendSymbols = (from: string, to: string) =>
  apiClient.get<ApiResponse<RecommendSymbol[]>>(`/recommend/symbols?from=${from}&to=${to}`);

/** 오늘 날짜(KST) "YYYY-MM-DD" */
export const kstToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

/** 실시간 급상승(기간별 순위) - GET /api/ranking/period (코스피200·코스닥150, 장중 5분 기록 기반, "실시간 급상승 보기" 켠 유저만) */
export const getPeriodRanking = (metric: RankingMetric, period: RankingPeriod, market: RankingMarket) =>
  apiClient.get<ApiResponse<RankingResult>>(`/ranking/period?metric=${metric}&period=${period}&market=${market}`);
export const RANKING_METRICS: { value: RankingMetric; label: string }[] = [
  { value: 'CHANGE',      label: '등락률' },
  { value: 'VOLUME',      label: '거래량' },
  { value: 'TRADE_VALUE', label: '거래대금' },
  { value: 'SURGE',       label: '거래증가율' },
];
export const RANKING_PERIODS: { value: RankingPeriod; label: string }[] = [
  { value: 0,  label: '오늘 누적' },
  { value: 5,  label: '5분' },
  { value: 10, label: '10분' },
  { value: 15, label: '15분' },
  { value: 30, label: '30분' },
  { value: 60, label: '1시간' },
];
export const RANKING_MARKETS: { value: RankingMarket; label: string }[] = [
  { value: 'ALL',       label: '전체' },
  { value: 'KOSPI200',  label: '코스피200' },
  { value: 'KOSDAQ150', label: '코스닥150' },
];
/** 급상승 추적 — 시각 하나 상세(date/time 생략 시 최근 날짜·마지막 시각) */
export const getFollowThrough = (volBasis: FollowVolBasis, minTradeValue: number, date?: string, time?: string) =>
  apiClient.get<ApiResponse<FollowDetail>>(
    `/ranking/follow?volBasis=${volBasis}&minTradeValue=${minTradeValue}${date ? `&date=${date}` : ''}${time ? `&time=${time}` : ''}`);
/** 급상승 추적 — 기간 요약(from/to 생략 시 최근 기록일부터 7일) */
export const getFollowThroughSummary = (volBasis: FollowVolBasis, minTradeValue: number, from?: string, to?: string) =>
  apiClient.get<ApiResponse<FollowSummary>>(
    `/ranking/follow/summary?volBasis=${volBasis}&minTradeValue=${minTradeValue}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`);
/** 선정 5분 거래대금 하한 — 저유동 종목이 몇 주 거래로 등락률 상위를 차지하는 노이즈 제거(기본 1억) */
export const FOLLOW_MIN_TRADE_VALUES: { value: number; label: string }[] = [
  { value: 0,           label: '제한 없음' },
  { value: 100_000_000, label: '1억 이상' },
  { value: 300_000_000, label: '3억 이상' },
  { value: 1_000_000_000, label: '10억 이상' },
];
export const DEFAULT_FOLLOW_MIN_TRADE_VALUE = 100_000_000;
/** 거래대금(원) → "1.2억" / "3,400만" */
export const formatWon = (v: number | null | undefined) =>
  v == null ? '-' : v >= 100_000_000 ? `${(v / 100_000_000).toFixed(1)}억` : `${Math.round(v / 10_000).toLocaleString()}만`;
export const FOLLOW_VOL_BASES: { value: FollowVolBasis; label: string }[] = [
  { value: 'PREV', label: '직전 5분 대비' },
  { value: 'HIST', label: '지난 거래일 평균 대비' },
];
/** 거래대금(원) → "1,234억" / "56만" 같은 짧은 표기 */
export const formatTradeValue = (won: number | null | undefined) => {
  if (won == null) return '-';
  const eok = won / 100_000_000;
  return eok >= 1 ? `${Math.round(eok).toLocaleString()}억` : `${Math.round(won / 10_000).toLocaleString()}만`;
};
/** 거래량 → "12.3만주" 같은 짧은 표기 */
export const formatVolume = (v: number | null | undefined) => {
  if (v == null) return '-';
  return v >= 10_000 ? `${(v / 10_000).toFixed(1)}만주` : `${v.toLocaleString()}주`;
};

/** 오늘(KST) 뉴스브리핑 추천 종목 - GET /api/recommend/symbols (없으면 빈 배열, 토글 여부 무관) */
export const getTodayRecommendSymbols = () =>
  apiClient.get<ApiResponse<RecommendSymbol[]>>('/recommend/symbols');