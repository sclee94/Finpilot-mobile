import { apiClient } from './apiClient';
import type { ApiResponse, PremarketConfig, PremarketOrder, PremarketRounds } from '../types';

/** 장전 시간외 예약 매수(2026-11-27) — 로그인 유저 본인 설정·기록 */
export const getPremarketConfig = () =>
  apiClient.get<ApiResponse<PremarketConfig>>('/premarket/config');

export const updatePremarketConfig = (cfg: Omit<PremarketConfig, 'hasLiveKey'>) =>
  apiClient.put<ApiResponse<void>>('/premarket/config', cfg);

export const getPremarketOrders = (days = 14) =>
  apiClient.get<ApiResponse<PremarketOrder[]>>(`/premarket/orders?days=${days}`);

/** 거래일 추천 회차 요약 — date 생략 시 지금 기준 대상 거래일(저녁이면 다음 영업일) */
export const getPremarketRounds = (date?: string) =>
  apiClient.get<ApiResponse<PremarketRounds>>(`/premarket/rounds${date ? `?date=${date}` : ''}`);

/** 회차 라벨 → 화면 표시 */
export const roundName = (label?: string | null) =>
  !label ? '' : label === 'EVENING' ? '전날 저녁' : label === '18' ? '초저녁' : /^\d{1,2}$/.test(label) ? `${label}시` : label;

/** 상태 코드 → 화면 표시 */
export const PREMARKET_STATUS_LABEL: Record<string, string> = {
  PLANNED: '08:20 주문 대기',
  RESERVED: '예약 접수',
  ORDERED: '주문 접수',
  ORDER_FAILED: '주문 실패',
  NOT_FILLED: '미체결',
  PARTIAL: '일부 체결',
  FILLED: '체결',
  SELL_ORDERED: '시가 매도 주문',
  SELL_FAILED: '매도 실패',
  SOLD: '시가 매도 완료',
  SELL_UNCONFIRMED: '매도 확인 필요',
  CANCELLED: '취소(재점검)',
};

/** 매수가(전일 종가) 대비 수익률(%) — 값이 없으면 null */
export const pctFrom = (base: number | null | undefined, v: number | null | undefined) =>
  base && v ? (Number(v) / Number(base) - 1) * 100 : null;
