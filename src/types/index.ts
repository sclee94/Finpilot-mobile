export interface ApiResponse<T> {
  status: number;
  message: string;
  data: T;
}

export interface PageResponse<T> {
  content: T[];
  totalCount: number;
  currentPage: number;
  totalPage: number;
  hasNext: boolean;
  size: number;
}

export interface User {
  userUid: string;
  userName: string;
  email: string;
  userPhone?: string;
  password?: string;
  permission: number;
  status: number;
  loginToken?: string;
  loginDate?: string;
  createdAt?: string;
  kisAppKey?: string;
  kisAppSecret?: string;
  kisAccountNo?: string;
  kisAccountProduct?: string;
  kisAccessToken?: string;
  kisTokenExpiredAt?: string;
  fcmToken?: string;
  kisPaperAppKey?: string;
  kisPaperAppSecret?: string;
  kisPaperAccountNo?: string;
  kisPaperAccountProduct?: string;
  kisPaperAccessToken?: string;
  kisPaperTokenExpiredAt?: string;
  tradingIntervalMinutes?: number; // 자동매매 판단 주기(분) — 5/10/15/30 중 선택, 기본 15
  tradingStartHour?: number | null; // 자동매매 신규진입 시작 시각(시) — 9/10/11/12 중 선택, null=10:10
  enableRecommendedSessionsLive?: number;  // 추천세션(외부 뉴스브리핑 연동) 실전 ON/OFF
  enableRecommendedSessionsPaper?: number; // 추천세션 모의 ON/OFF
  recommendedStrategyConfigId?: number;    // 추천세션에 쓸 전략 — 기존 공용 전략 중 지정
  enableRealtimeGainers?: number;          // 실시간 급상승 종목 보기 ON/OFF (조회 전용)
}

/**
 * trading_session 테이블 매핑 (KOSPI 거래량+모멘텀 전략)
 * currentPosition: 'NONE' | 'LONG' (공매도 없음)
 * currentEquity: 현재잔고 / initialBalance 비율
 * initialBalance: 수익률 계산 기준점 — 세션 생성/초기화 시점의 실제 KIS 잔고 (자동 캡처)
 */
export interface TradingSession {
  id: string;
  userUid: string;
  strategyConfigId: number | null;
  mode: 'LIVE' | 'PAPER';
  symbol: string;
  symbolName: string | null;
  category?: string | null; // "KOSPI200" | "KOSDAQ150" | "NASDAQ100" 등 — 직접입력 세션은 null
  isRecommended?: number | null; // 1=뉴스브리핑 추천으로 자동 생성된 세션(15:40 미보유 시 자동 삭제)
  active: number;
  currentPosition: 'NONE' | 'LONG';
  pendingOrderNo?: string | null;    // 지정가 진입 체결 대기 중인 KIS 주문번호(있으면 대기 중, 포지션은 아직 NONE)
  pendingOrderPrice?: number | null; // 대기 중인 지정가
  pendingOrderQty?: number | null;   // 대기 중인 주문 수량
  sharesHeld: number | null;
  avgEntryPrice: number | null;
  currentEquity: number | null;
  initialBalance: number | null;
  isStrategyUpdate: number;
  isForceCloseEnabled: number;
  createdAt: string;
  lastUpdatedAt: string;
  strategyConfig?: {
    id: number;
    name?: string | null;
    takeProfitPct?: number;
    stopLossPct?: number;
    pullbackMinPct?: number;
    pullbackMaxPct?: number;
    buyingVolumeRatio?: number;
    stopLossVolumeRatio?: number;
    pullbackVolumeRatio?: number;
  } | null;
  userDTO?: { userName?: string } | null;
}

/** strategy_config 테이블 매핑 (KOSPI 전략, 유저별 커스텀 가능) */
export interface StrategyConfig {
  id?: number;
  userUid?: string | null;      // 소유자 — null이면 관리자 지정 추천(공용) 전략
  isPublic?: number;            // 1=모두 사용 가능(공용), 0=본인 전용
  name?: string | null;         // 전략 이름
  takeProfitPct?: number;       // 즉시 익절 기준 % (당일 시가 대비)
  stopLossPct?: number;         // 즉시 손절 기준 % (매수가 대비)
  pullbackMinPct?: number;      // 눌림목 최소 하락폭 % (당일 고가 대비)
  pullbackMaxPct?: number;      // 눌림목 최대 하락폭 % (당일 고가 대비)
  buyingVolumeRatio?: number;   // 불타기 거래량 기준 % (현재 >= 평균 × ratio/100)
  stopLossVolumeRatio?: number; // 손절 거래량 기준 % (현재 >= 평균 × ratio/100)
  pullbackVolumeRatio?: number; // 눌림목 거래량 기준 % (현재 <= 평균 × ratio/100)
  rsiOversold?: number;               // 눌림목 매수 보너스 RSI(14) 과매도 기준 (미만이면 보너스)
  rsiOverbought?: number;             // 익절 조기청산 RSI(14) 과매수 기준 (초과면 강화)
  rsiExitMinGainPct?: number;         // RSI 과매수 조기청산 발동 최소 수익률 % (매수가 대비)
  scoreTakeProfitThreshold?: number;  // 익절 스코어링 매도 문턱값 (0~4점 만점)
  scoreStopLossThreshold?: number;    // 손절 스코어링 매도 문턱값 (0~4점 만점)
  volBaselineCv?: number;             // 변동성 배수 산출 기준 ATR%(평범한 30분 True Range 변동률) — 필드명은 과거 CV% 시절 그대로 유지
  volMultMin?: number;                // 변동성 배수 하한
  volMultMax?: number;                // 변동성 배수 상한
  stopLossCooldownMinutes?: number;   // 손절 후 재진입 쿨다운 (분)
  adxPeriod?: number;                 // ADX 계산 기간 (기본 14)
  adxThreshold?: number;              // ADX 추세강도 진입 게이트 문턱값 (미만이면 신규진입 차단, 청산엔 미적용)
  pullbackTrendMaDays?: number;       // 눌림목 일봉 추세 게이트 — N일 이동평균 (현재가가 이 위에 있어야 눌림목 인정)
  riskPerTradePct?: number;           // 트레이드당 리스크 상한 % (계좌총액 기준) — 손절 시 이 비율만 잃도록 매수금액을 ATR 기반으로 캡
  gradeCutoffBullish?: number;        // 시장+종목 상대강도 필터 — 불타기 컷오프 (등급이 이보다 나쁘면 차단, 기본 12)
  gradeCutoffPullback?: number;       // 시장+종목 상대강도 필터 — 눌림목 컷오프 (등급이 이보다 나쁘면 차단, 기본 14)
  enableDayLowBuy?: number;           // 당일 저점 매수 ON/OFF (1=ON, 0/null=OFF) — 기존 불타기/눌림목과 병행 동작
  dayLowBufferPct?: number;           // 당일 저가 대비 허용 오차 % (0=정확히 같아야 인정)
  dayLowRequireRsiOversold?: number;  // 당일저점 매수에 RSI 과매도(rsiOversold 기준) 조건 추가 요구 여부 (1=요구)
  enableImmediateStopLoss5Min?: number; // 5분마다 즉시손절 안전망 ON/OFF (1=ON, 0/null=OFF) — 변동성배수 미적용 순수 손절선만 5분마다 재확인
  enableGapDownExit?: number; // 갭하락 시가 매도 ON/OFF (1=ON, 0/null=OFF) — 이월 포지션이 시가가 전일 종가 대비 gapDownExitPct% 이상 낮으면 09:00:30 매도
  gapDownExitPct?: number;    // 갭하락 매도 기준 % (기본 1.0)
  enableLimitEntry?: number;  // 지정가 진입 ON/OFF (1=ON, 0/null=OFF) — 신규 매수를 신호가×(1-limitEntryPct%) 지정가로, 15:00 미체결 취소
  limitEntryPct?: number;     // 지정가 진입 할인폭 % (기본 0.5)
  createdAt?: string;
}

/** strategy_menu 테이블 매핑 (매수 등급별 매수 비율) */
export interface StrategyMenu {
  id: number;
  name: string;       // 예: "불타기 1등급"
  menuType: 'BULLISH' | 'PULLBACK' | 'DAYLOW' | 'TAKE_PROFIT' | 'STOP_LOSS';
  menuGrade: number;
  buyRatio: number | null; // 매수 비율 % — 매도/제외 등급은 null
  createdAt: string;
}

export interface BacktestTrade {
  id: number;
  backtestResultId: number;
  userUid: string;
  tradeNo: number;
  symbol: string;
  direction: string;
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  shares: number;
  addCount?: number;
  buyEvents?: string; // JSON 문자열 — addCount>0일 때만 파싱해서 사용
  positionSizePct: number;
  result: string;
  returnPct: number;
  equity: number;
}

/** 기간 종료 시 청산 안 된 보유분(포트폴리오 백테스트, 강제청산 꺼진 세션의 이월분) — 수익률엔 이 평가손익이 포함됨 */
export interface OpenPosition {
  symbol: string;
  direction: string;
  entryTime: string;
  lastTime: string | null; // 평가 기준 시각(마지막 봉), 그날 데이터 없으면 null(진입가로 평가)
  entryPrice: number;
  lastPrice: number;
  shares: number;
  addCount: number;
  positionSizePct: number;
  unrealizedPct: number;
  unrealizedAmount: number;
}

export interface BacktestResult {
  id: number;
  userUid: string;
  userName?: string;
  strategyConfigId: number | null;
  symbol: string;
  initialCapital?: number | null; // 시작 자본금(원) — 2026-10-21 이전 결과는 null
  periodStart: string;
  periodEnd: string;
  periodDays: number;
  totalTrades: number;
  winRate: number;
  returnPct: number;
  mddPct: number;
  sharpe: number | null;
  sharpeNote: string | null;
  openPositions?: string | null; // JSON 문자열(OpenPosition[]) — 기간 종료 시 미청산 보유분, 2026-11-09 이전 결과·없음이면 null
  strategyTitle?: string | null;
  createdAt: string;
  trades?: BacktestTrade[];
}

/** symbol_universe 테이블 매핑 (실전투자 종목 선택 리스트, 카테고리별) */
export interface SymbolUniverse {
  symbol:         string;
  symbolName:     string;
  category:       'KOSPI200' | 'KOSDAQ150' | 'NASDAQ100';
  lastPrice:      number | null;
  marketCap:      number | null;
  priceUpdatedAt: string | null;
}

/** 외부 뉴스브리핑이 보낸 오늘의 추천 종목 (recommend_symbol) — 추천세션 토글과 무관하게 조회 가능 */
/** 실시간 급상승(기간별 순위) 1건 — 코스피200·코스닥150, 장중 5분 시세 기록으로 서버가 계산(조회 전용) */
export interface RankingItem {
  rank:           number;
  symbol:         string;           // 005930.KS
  code:           string;
  name:           string | null;
  category:       string | null;    // KOSPI200 | KOSDAQ150
  price:          number | null;
  todayChangePct: number | null;    // 전일 대비(%)
  changePct:      number | null;    // 선택한 기간 등락률(%) — 오늘 누적이면 전일 대비와 같음
  volume:         number | null;    // 기간 거래량
  tradeValue:     number | null;    // 기간 거래대금(근사, 원)
  surgePct:       number | null;    // 거래증가율(%) — 지난 거래일 같은 시각(구간) 평균 대비, 기록 없으면 null
}

export type RankingMetric = 'CHANGE' | 'VOLUME' | 'TRADE_VALUE' | 'SURGE';
export type RankingPeriod = 0 | 5 | 10 | 15 | 30 | 60;   // 0 = 오늘 누적
export type RankingMarket = 'ALL' | 'KOSPI200' | 'KOSDAQ150';

export interface RankingResult {
  date:          string;            // 기록 날짜(장 시작 전·휴장일엔 직전 거래일)
  fromTime:      string | null;     // 비교 시작 슬롯(오늘 누적이면 null)
  toTime:        string;            // 마지막 슬롯(HH:mm)
  period:        RankingPeriod;
  actualMinutes: number;            // 실제 비교 구간(장 초반엔 선택한 기간보다 짧을 수 있음)
  shortened:     boolean;
  metric:        RankingMetric;
  market:        RankingMarket;
  historyDays:   number;            // 거래증가율 기준에 쓴 지난 거래일 수
  items:         RankingItem[];
}

/** 급상승 추적(백테스트탭) — 5분 급상승 선정 종목이 이후에도 유지됐는지(장중 5분 기록 기반, 조회 전용) */
export type FollowVolBasis = 'PREV' | 'HIST';   // 거래량 등락률 기준: 직전 5분 대비 | 지난 거래일 같은 구간 평균 대비

export interface FollowHorizon {
  label:       string;            // "+10분" … "장 마감"
  time:        string | null;     // 그 시점 슬롯(기록 없으면 null)
  returnPct:   number | null;     // 선정 시각 가격 대비 수익률(%)
  priceUp:     boolean | null;
  vol5:        number | null;     // 그 시점 최근 5분 거래량
  volVsBase:   number | null;     // 그 시점 5분 거래량 ÷ 선정 직전 평소 5분 거래량(배)
  volKept:     boolean | null;    // volVsBase ≥ keepMultiple(평소 거래량 없으면 null)
}

export interface FollowPick {
  rank:           number;
  symbol:         string;
  code:           string;
  name:           string | null;
  category:       string | null;
  price:          number;
  todayChangePct: number | null;
  price5Pct:      number | null;  // 선정 시 최근 5분 주가 상승률
  vol5:           number | null;  // 선정 시 최근 5분 거래량
  tradeValue5:    number | null;  // 선정 시 최근 5분 거래대금(원)
  volRatioPct:    number | null;  // 선정 시 거래량 등락률
  volRank:        number | null;
  baseVol5:       number | null;  // 평소 5분 거래량(선정 직전 30분 평균)
  volVsBase:      number | null;  // 선정 시 5분 거래량 ÷ 평소(배)
  horizons:       FollowHorizon[];
}

export interface FollowDetail {
  date:        string;
  time:        string | null;
  volBasis:    FollowVolBasis;
  minTradeValue: number;          // 선정 5분 거래대금 하한(원)
  keepMultiple:  number;          // 거래량 유지 기준(평소의 몇 배)
  historyDays: number;
  times:       string[];          // 그날 선정 가능한 시각
  dates:       string[];          // 기록 있는 날짜(최근순)
  picks:       FollowPick[];
  baseline:    { label: string; avgReturnPct: number | null }[];   // 같은 시각 전 종목 평균 수익률(비교 기준)
}

export interface FollowSummaryRow {
  label:                string;
  samples:              number;
  avgReturnPct:         number | null;
  upRatioPct:           number | null;
  volKeptRatioPct:      number | null;
  bothKeptRatioPct:     number | null;
  baselineAvgReturnPct: number | null;
}

export interface FollowSummary {
  from:     string;
  to:       string;
  volBasis: FollowVolBasis;
  minTradeValue: number;
  keepMultiple:  number;
  days:     number;
  dates:    string[];
  buckets:  { bucket: 'ALL' | 'AM' | 'PM'; selections: number; rows: FollowSummaryRow[] }[];
}

export interface RecommendSymbol {
  symbol:        string;
  symbolName:    string | null;  // symbol_universe 미등록 종목이면 null
  category:      string | null;
  direction:     'UP' | 'DOWN';  // UP=상승 예상(추천세션 생성) / DOWN=하락 예상(그날 모든 세션 신규매수·추가매수 차단, 매도는 기존 규칙)
  strength?:     'WEAK' | 'MEDIUM' | 'STRONG' | 'VERY_STRONG' | null;  // 예상 강도(약/중/강/매우강) — 상승이면 추천세션 매수조건 0/25/50/75% 완화, null=약
  score?:        number | null;  // 브리핑 점수(상승: 약·중=4, 강·매우강=5) — 기록용
  recommendDate: string;
  createdAt:     string | null;
}
export interface TradeHistory {
  id: string;
  tradingSessionId: string;
  userUid: string;
  strategyConfigId: number | null;
  mode: 'LIVE' | 'PAPER';
  symbol: string;
  symbolName: string | null;
  category?: string | null; // "KOSPI200" | "KOSDAQ150" | "NASDAQ100" 등 — 세션에서 복사(비정규화)
  action: 'BUY' | 'SELL' | 'ADD_LONG' | 'SELL_SHORT' | 'CLOSE_LONG' | 'CLOSE_SHORT';
  shares: number;
  orderStatus: 'SUCCESS' | 'FAILED';
  entryPrice: number | null;
  entryAt: string | null;
  exitPrice: number | null;
  exitAt: string | null;
  realizedPnl: number | null;
  stopPrice: number | null;
  tpPrice: number | null;
  barsHeld: number | null;
  currentEquity: number | null;
  peakEquity: number | null;
  errorMessage: string | null;
  menuGrade: number | null;
  createdAt: string;
  userName?: string | null;
}

/**
 * 종목 추천(스크리너) — POST /api/screener/recommend 응답.
 * 자동매매와 분리된 읽기전용 기능(trading_session 미생성) — "추가" 액션을 눌러야만
 * insertTradingSession으로 이어짐.
 */
export interface ScreenerRecommendation {
  symbol: string;
  symbolName: string | null;
  direction: 'BULLISH' | 'PULLBACK' | 'MEANREVERT';
  currentPrice: number;
  patternGrade: number | null;  // 패턴 점수 등급(1~2, strategy_menu 매칭용) — MEANREVERT는 항상 null
  patternScore: number | null;
  marketGrade: number | null;   // 시장+종목 상대강도 등급(1~15, 낮을수록 좋음) — MEANREVERT는 항상 null
  validated: boolean;           // true=평균회귀(research/holdout 검증됨) / false=불타기·눌림목(참고용, 방향예측력 미검증)
  strategyConfigId: number | null;  // "추가" 시 이 ID를 그대로 써야 함(방향별로 다른 전략에 연결됨)
}

export interface ScreenerResult {
  scannedCount: number;
  skippedNoDataCount: number;
  recommendations: ScreenerRecommendation[];
}

/** 장전 시간외 예약 매수 설정(2026-11-27) — 행이 없으면 서버가 꺼짐 + 기본 비율(10/15/20)로 응답 */
export interface PremarketConfig {
  enabled:         number;   // 1=켬
  ratioMedium:     number;   // 중: 종목당 주문가능현금 대비 %
  ratioStrong:     number;   // 강
  ratioVeryStrong: number;   // 매우강
  hasLiveKey?:     boolean;  // 실전 KIS 키·계좌 등록 여부(켜기 가능 여부)
}

/** 장전 시간외 예약 매수 1건 — 전일 종가로 사서 시가에 판다. price1000/priceClose는 "들고 갔다면" 가상 기록 */
/** 거래일 추천 회차 요약(2026-11-29) — GET /premarket/rounds */
export interface PremarketRoundSymbol {
  symbol:  string;
  summary: string;   // 예: "21시·02시(매우강) 추천 (2회) · 07시 금지"
  count:   number;
  latest:  { direction: 'UP' | 'DOWN'; strength: string };
  history: { round: string; briefingAt: string; direction: string; strength: string | null }[];
}
export interface PremarketRounds {
  tradeDate: string;
  symbols:   PremarketRoundSymbol[];
}

export interface PremarketOrder {
  id:             number;
  tradeDate:      string;
  symbol:         string;
  symbolName:     string | null;
  strength:       'MEDIUM' | 'STRONG' | 'VERY_STRONG';
  ratioPct:       number;
  orderableCash:  number | null;
  prevClose:      number | null;  // 매수가(전일 종가)
  orderQty:       number;
  orderMethod:    'RESV' | 'LIVE' | null;
  kisOrderNo?:    string | null;  // 실제 주문번호(예약주문은 08:21 확인 때 채움)
  cycleNo?:       number;         // 재예약 회차(취소 후 다시 예약하면 +1, 2026-11-29)
  leg?:           number;         // 1 기본 예약 / 2 추가 예약(재점검 결과 매우강)
  roundLabel?:    string | null;  // 이 예약을 만든 회차(EVENING / 02 / 07)
  ordTmd?:        string | null;  // 본주문 전환 후 주문시각(HHMMSS)
  status:         string;
  filledQty:      number;
  sellPrice:      number | null;  // 실제 매도가(시가)
  openPrice:      number | null;
  price1000:      number | null;
  priceClose:     number | null;
  note:           string | null;
}
