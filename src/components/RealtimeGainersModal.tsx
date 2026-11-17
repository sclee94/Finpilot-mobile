import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl, AppState,
} from 'react-native';
import { colors } from '../constants/colors';
import { authStorage } from '../utils/auth';
import { getUser, userUpdate } from '../api/userApi';
import {
  formatTradeValue, formatVolume, getPeriodRanking, RANKING_MARKETS, RANKING_METRICS, RANKING_PERIODS,
} from '../api/symbolApi';
import CategoryBadge from './CategoryBadge';
import type { RankingItem, RankingMarket, RankingMetric, RankingPeriod, RankingResult, TradingSession } from '../types';

const REFRESH_MS = 60_000; // 기록은 5분마다 쌓이지만 조회는 DB만 읽어 가벼우므로 1분마다 확인

const signed = (v: number | null | undefined) =>
  v == null ? '-' : `${Number(v) >= 0 ? '+' : ''}${Number(v).toFixed(2)}%`;
const upDownColor = (v: number | null | undefined) => (v == null ? colors.textDim : Number(v) >= 0 ? colors.rose : colors.sky);

/** 선택한 지표의 값(오른쪽 큰 글씨) */
function metricValue(g: RankingItem, metric: RankingMetric): { text: string; color: string } {
  switch (metric) {
    case 'VOLUME':      return { text: formatVolume(g.volume), color: colors.text };
    case 'TRADE_VALUE': return { text: formatTradeValue(g.tradeValue), color: colors.text };
    case 'SURGE':       return { text: g.surgePct != null ? `${Number(g.surgePct).toLocaleString()}%` : '-', color: colors.amber };
    default:            return { text: signed(g.changePct), color: upDownColor(g.changePct) };
  }
}

/** 실시간 급상승(기간별 순위, 조회 전용) — 세션탭 "실시간급상승" 플로팅 버튼으로 연다.
 * 코스피200·코스닥150 전 종목을 장중 5분마다 저장한 기록으로 서버가 계산한다(조회 시 KIS 호출 없음).
 * 켜기/끄기는 누르는 즉시 저장되고(웹 실전투자탭과 같은 설정), 켠 유저가 있어야 서버가 5분 시세를 수집한다. */
export default function RealtimeGainersModal({
  visible,
  onClose,
  sessions,
}: {
  visible: boolean;
  onClose: () => void;
  sessions: TradingSession[]; // 세션탭이 이미 불러온 목록 — 종목별 내 세션 상태(실전/모의, 보유중) 표시용
}) {
  const [enabled, setEnabled] = useState<boolean | null>(null); // null = 설정 조회 전
  const [saving, setSaving] = useState(false);
  const [metric, setMetric] = useState<RankingMetric>('CHANGE');
  const [period, setPeriod] = useState<RankingPeriod>(0);
  const [market, setMarket] = useState<RankingMarket>('ALL');
  const [result, setResult] = useState<RankingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setEnabled(null);
    (async () => {
      const u = await authStorage.get();
      if (!u?.userUid) return;
      try {
        const res = await getUser({ userUid: u.userUid });
        setEnabled(res.data?.enableRealtimeGainers === 1);
      } catch {
        setEnabled(false);
      }
    })();
  }, [visible]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getPeriodRanking(metric, period, market);
      if (res.status < 400 && res.data) {
        setResult(res.data);
        setError('');
      } else {
        setResult(null);
        setError(res.message || '순위를 불러오지 못했습니다.');
      }
    } catch {
      setError('서버 연결에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [metric, period, market]);

  // 화면이 열려 있고 켜져 있으면 즉시 + 1분마다(앱이 전면일 때만) 갱신
  useEffect(() => {
    if (!visible || !enabled) return;
    load();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') load();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [visible, enabled, load]);

  const handleToggle = async () => {
    const u = await authStorage.get();
    if (!u?.userUid || saving || enabled === null) return;
    const next = !enabled;
    setSaving(true);
    try {
      const res = await userUpdate({ userUid: u.userUid, enableRealtimeGainers: next ? 1 : 0 });
      if (res.status < 400) {
        setEnabled(next);
        if (!next) { setResult(null); setError(''); }
      } else {
        setError(res.message || '설정 저장에 실패했습니다.');
      }
    } catch {
      setError('서버 연결에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const items = result?.items ?? [];

  const chips = <T extends string | number>(list: { value: T; label: string }[], value: T, onPick: (v: T) => void) => (
    <View style={s.chipRow}>
      {list.map((o) => (
        <TouchableOpacity key={String(o.value)} onPress={() => onPick(o.value)}
          style={[s.chip, value === o.value && s.chipActive]} activeOpacity={0.8}>
          <Text style={[s.chipText, value === o.value && s.chipTextActive]}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.container}>
        <View style={s.handle} />
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>실시간 급상승</Text>
            <Text style={s.subtitle}>코스피200·코스닥150 기간별 순위 · 보기 전용(세션·주문 없음)</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={s.closeBtn}>
            <Text style={s.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={s.scroll}
          refreshControl={enabled ? <RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.teal} /> : undefined}
        >
          <TouchableOpacity
            onPress={handleToggle}
            disabled={saving || enabled === null}
            style={[s.togglePill, enabled ? s.togglePillOn : s.togglePillOff]}
            activeOpacity={0.7}
          >
            {saving || enabled === null
              ? <ActivityIndicator color={colors.teal} />
              : <Text style={[s.togglePillText, { color: enabled ? colors.teal : colors.textDim }]}>
                  실시간 급상승 보기 {enabled ? 'ON' : 'OFF'}
                </Text>}
          </TouchableOpacity>
          <Text style={s.hint}>켜면 장중 5분마다 시세를 저장하고, 화면을 열어둔 동안 1분마다 갱신합니다.</Text>

          {enabled && (
            <>
              {chips(RANKING_METRICS, metric, setMetric)}
              {chips(RANKING_PERIODS, period, setPeriod)}
              {chips(RANKING_MARKETS, market, setMarket)}

              {result && (
                <Text style={s.asOf}>
                  기준 {result.date} {result.toTime}
                  {result.fromTime ? ` (${result.fromTime} → ${result.toTime}, ${result.actualMinutes}분)` : ''} · 당겨서 새로고침
                </Text>
              )}
              {result?.shortened && result.period > 0 && (
                <Text style={[s.hint, { color: colors.amber }]}>장 초반이라 기록이 {result.actualMinutes}분치뿐이어서 그만큼만 비교했습니다.</Text>
              )}
              {metric === 'SURGE' && result && result.historyDays === 0 && (
                <Text style={[s.hint, { color: colors.amber }]}>거래증가율은 지난 거래일 기록이 하루 이상 쌓인 다음 거래일부터 계산됩니다.</Text>
              )}
              {error ? <Text style={[s.hint, { color: colors.rose }]}>{error}</Text> : null}

              {items.length === 0 ? (
                <Text style={s.hint}>{loading ? '불러오는 중...' : '표시할 종목이 없습니다.'}</Text>
              ) : (
                items.map((g) => {
                  const mv = metricValue(g, metric);
                  const mySessions = sessions.filter(ss => ss.symbol?.split('.')[0] === g.code);
                  return (
                    <View key={g.symbol} style={s.row}>
                      <Text style={s.rank}>{g.rank}</Text>
                      <View style={{ flex: 1 }}>
                        <View style={s.nameRow}>
                          <Text style={s.name} numberOfLines={1}>{g.name ?? g.code}</Text>
                          <Text style={s.code}>{g.code}</Text>
                          <CategoryBadge category={g.category} />
                          {mySessions.map(ss => (
                            <Text key={ss.id} style={[s.code, { color: ss.mode === 'LIVE' ? colors.rose : colors.sky }]}>
                              {ss.mode === 'LIVE' ? '실전' : '모의'}{ss.currentPosition === 'LONG' ? ' 보유중' : ''}
                            </Text>
                          ))}
                        </View>
                        <Text style={s.detail}>
                          {g.price != null ? Number(g.price).toLocaleString() : '-'}원 · 전일{' '}
                          <Text style={{ color: upDownColor(g.todayChangePct) }}>{signed(g.todayChangePct)}</Text>
                          {result && result.period > 0 && (
                            <>{' '}· 기간 <Text style={{ color: upDownColor(g.changePct) }}>{signed(g.changePct)}</Text></>
                          )}
                        </Text>
                        <Text style={s.detail}>
                          거래량 {formatVolume(g.volume)} · 거래대금 {formatTradeValue(g.tradeValue)}
                          {g.surgePct != null ? ` · 증가율 ${Number(g.surgePct).toLocaleString()}%` : ''}
                        </Text>
                      </View>
                      <Text style={[s.metric, { color: mv.color }]}>{mv.text}</Text>
                    </View>
                  );
                })
              )}
              <Text style={[s.hint, { marginTop: 8, marginBottom: 32 }]}>
                기간은 마지막 기록 시각에서 거슬러 올라간 구간(5분 단위)입니다. 거래대금은 근사치, 거래증가율은 지난 거래일(최대 20일)
                같은 시각·구간 평균 대비입니다. 장 시작 전·휴장일엔 직전 거래일 기록이 보입니다.
              </Text>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  container:      { flex: 1, backgroundColor: colors.surface },
  handle:         { width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 },
  header:         {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1, borderBottomColor: colors.borderDim,
  },
  title:          { fontSize: 17, fontWeight: '700', color: colors.text },
  subtitle:       { fontSize: 12, color: colors.textDim, marginTop: 4 },
  closeBtn:       { padding: 4 },
  closeText:      { fontSize: 16, color: colors.textDim },
  scroll:         { flex: 1, padding: 16 },
  togglePill:     { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, alignItems: 'flex-start' },
  togglePillOn:   { backgroundColor: colors.tealDim, borderColor: colors.teal },
  togglePillOff:  { backgroundColor: colors.bg, borderColor: colors.borderDim },
  togglePillText: { fontSize: 14, fontWeight: '600' },
  hint:           { fontSize: 12, color: colors.textDim, marginTop: 8, marginBottom: 8 },
  chipRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip:           { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderDim },
  chipActive:     { backgroundColor: colors.tealDim, borderColor: colors.teal },
  chipText:       { fontSize: 12, fontWeight: '600', color: colors.textDim },
  chipTextActive: { color: colors.teal },
  asOf:           { fontSize: 11, color: colors.textDim, marginTop: 10, marginBottom: 6 },
  row:            {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.bg, borderRadius: 10, borderWidth: 1, borderColor: colors.borderDim,
    padding: 12, marginBottom: 6,
  },
  rank:           { width: 22, fontSize: 12, color: colors.textDim, textAlign: 'right' },
  nameRow:        { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  name:           { fontSize: 14, fontWeight: '600', color: colors.text, flexShrink: 1 },
  code:           { fontSize: 11, color: colors.textDim },
  detail:         { fontSize: 11, color: colors.textDim, marginTop: 3 },
  metric:         { fontSize: 15, fontWeight: '700' },
});
