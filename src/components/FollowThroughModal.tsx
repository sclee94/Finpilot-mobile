import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { colors } from '../constants/colors';
import {
  DEFAULT_FOLLOW_MIN_TRADE_VALUE, FOLLOW_MIN_TRADE_VALUES, FOLLOW_VOL_BASES, formatVolume, formatWon,
  getFollowThrough, getFollowThroughSummary,
} from '../api/symbolApi';
import CategoryBadge from './CategoryBadge';
import type { FollowDetail, FollowSummary, FollowVolBasis } from '../types';

const signed = (v: number | null | undefined, digits = 2) =>
  v == null ? '-' : `${Number(v) >= 0 ? '+' : ''}${Number(v).toFixed(digits)}%`;
const upDownColor = (v: number | null | undefined) => (v == null ? colors.textDim : Number(v) >= 0 ? colors.rose : colors.sky);
const pctText = (v: number | null | undefined) => (v == null ? '-' : `${Number(v).toFixed(1)}%`);
const multText = (v: number | null | undefined) => (v == null ? '-' : `${Number(v).toFixed(1)}배`);

const BUCKETS: { value: 'ALL' | 'AM' | 'PM'; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'AM',  label: '오전 선정' },
  { value: 'PM',  label: '오후 선정' },
];

/** 급상승 추적(백테스트탭) — "5분 급상승 종목이 이후에도 계속 올랐나"를 장중 5분 기록으로 확인한다(조회 전용).
 * 선정: 5분 거래대금 하한 통과 종목 중 최근 5분 거래량 등락률 상위 10 → 그중 5분 주가가 오른 종목 → 상승률 상위 5.
 * 추적: +5/10/15/30/60분·장 마감, 거래량 유지 = 그 시점 5분 거래량이 선정 직전 평소(30분 평균)의 keepMultiple배 이상. */
export default function FollowThroughModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<'DETAIL' | 'SUMMARY'>('DETAIL');
  const [volBasis, setVolBasis] = useState<FollowVolBasis>('PREV');
  const [minTradeValue, setMinTradeValue] = useState<number>(DEFAULT_FOLLOW_MIN_TRADE_VALUE);
  const [date, setDate] = useState<string | undefined>(undefined);
  const [time, setTime] = useState<string | undefined>(undefined);
  const [detail, setDetail] = useState<FollowDetail | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [bucket, setBucket] = useState<'ALL' | 'AM' | 'PM'>('ALL');
  const [summary, setSummary] = useState<FollowSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getFollowThrough(volBasis, minTradeValue, date, time);
      if (res.status < 400 && res.data) { setDetail(res.data); setError(''); }
      else { setDetail(null); setError(res.message || '급상승 추적을 불러오지 못했습니다.'); }
    } catch {
      setError('서버 연결에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [volBasis, minTradeValue, date, time]);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
      const res = await getFollowThroughSummary(volBasis, minTradeValue, valid(from) ? from : undefined, valid(to) ? to : undefined);
      if (res.status < 400 && res.data) {
        setSummary(res.data); setError('');
        if (!valid(from)) setFrom(res.data.from);
        if (!valid(to)) setTo(res.data.to);
      } else { setSummary(null); setError(res.message || '급상승 추적 요약을 불러오지 못했습니다.'); }
    } catch {
      setError('서버 연결에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [volBasis, minTradeValue, from, to]);

  useEffect(() => {
    if (visible && mode === 'DETAIL') loadDetail();
  }, [visible, mode, loadDetail]);

  // 요약은 기간 계산이 무거울 수 있어 모드 진입·기준 변경 때만 자동 조회, 기간은 "조회" 버튼으로
  useEffect(() => {
    if (visible && mode === 'SUMMARY') loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mode, volBasis, minTradeValue]);

  const chip = (active: boolean, label: string, onPress: () => void, key?: string) => (
    <TouchableOpacity key={key ?? label} onPress={onPress} style={[s.chip, active && s.chipActive]} activeOpacity={0.8}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
  const summaryRows = summary?.buckets.find(b => b.bucket === bucket);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.container}>
        <View style={s.handle} />
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>급상승 추적</Text>
            <Text style={s.subtitle}>5분 급상승 종목이 이후에도 유지됐는지 · 조회 전용</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={s.closeBtn}>
            <Text style={s.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={s.scroll}>
          <Text style={s.hint}>
            선정: 5분 거래대금이 하한 이상인 종목 중 최근 5분 거래량 등락률 상위 10 → 그중 5분 주가가 오른 종목 → 상승률 상위 5.
            이후 5분·10분·15분·30분·1시간·장 마감까지 주가가 올라 있는지, 거래량이 평소(선정 직전 30분 평균)의 {detail?.keepMultiple ?? summary?.keepMultiple ?? 2}배 이상 유지됐는지 봅니다.
          </Text>
          <View style={s.chipRow}>
            {chip(mode === 'DETAIL', '시각별 상세', () => setMode('DETAIL'))}
            {chip(mode === 'SUMMARY', '기간 요약', () => setMode('SUMMARY'))}
          </View>
          <View style={s.chipRow}>
            {FOLLOW_VOL_BASES.map(v => chip(volBasis === v.value, `거래량 ${v.label}`, () => setVolBasis(v.value), v.value))}
          </View>
          <View style={s.chipRow}>
            {FOLLOW_MIN_TRADE_VALUES.map(o => chip(minTradeValue === o.value, `5분 거래대금 ${o.label}`, () => setMinTradeValue(o.value), String(o.value)))}
          </View>
          {error ? <Text style={[s.hint, { color: colors.rose }]}>{error}</Text> : null}

          {mode === 'DETAIL' ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={s.chipRowNoWrap}>
                  {(detail?.dates ?? []).map(d => chip(detail?.date === d, d, () => { setDate(d); setTime(undefined); }, d))}
                </View>
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                <View style={s.chipRowNoWrap}>
                  {(detail?.times ?? []).map(t => chip(detail?.time === t, t, () => setTime(t), t))}
                </View>
              </ScrollView>
              {volBasis === 'HIST' && detail && detail.historyDays === 0 && (
                <Text style={[s.hint, { color: colors.amber }]}>이 날짜 이전 기록이 없어 "지난 거래일 평균 대비"를 계산할 수 없습니다.</Text>
              )}

              {!detail || detail.picks.length === 0 ? (
                <Text style={s.hint}>{loading ? '불러오는 중...' : '이 시각에 선정된 종목이 없습니다.'}</Text>
              ) : (
                <>
                  <Text style={s.hint}>
                    주가 = 선정 시각 가격 대비 그 시점까지의 상승·하락률. 거래량 = 그 시점 5분 거래량이 평소(선정 직전 30분 평균)의 몇 배인지
                    ({detail.keepMultiple}배 이상이면 노란색 = 유지).
                  </Text>
                  {detail.picks.map(p => (
                    <View key={p.symbol} style={s.card}>
                      <View style={s.nameRow}>
                        <Text style={s.rank}>{p.rank}</Text>
                        <Text style={s.name} numberOfLines={1}>{p.name ?? p.code}</Text>
                        <Text style={s.code}>{p.code}</Text>
                        <CategoryBadge category={p.category} />
                      </View>
                      <Text style={s.detail}>{detail.time} 선정 · {Number(p.price).toLocaleString()}원</Text>
                      <Text style={s.detail}>
                        선정 시 5분 주가 <Text style={{ color: upDownColor(p.price5Pct), fontWeight: '700' }}>{signed(p.price5Pct)}</Text>
                        {'  '}·  5분 거래량 <Text style={{ color: colors.amber, fontWeight: '700' }}>{pctText(p.volRatioPct)}</Text>
                        {' '}({p.volRank}위, {formatVolume(p.vol5)}, {formatWon(p.tradeValue5)})
                      </Text>
                      <Text style={s.detail}>
                        평소 대비 <Text style={{ color: colors.amber, fontWeight: '700' }}>{multText(p.volVsBase)}</Text>
                        {' '}(평소 5분 {formatVolume(p.baseVol5)})
                      </Text>
                      {p.horizons.map(h => (
                        <View key={h.label} style={s.hRow}>
                          <Text style={s.hLabel}>{h.label}</Text>
                          {h.time == null || h.returnPct == null ? (
                            <Text style={s.hDim}>기록 없음</Text>
                          ) : (
                            <>
                              <Text style={s.hTag}>주가</Text>
                              <Text style={[s.hRet, { color: upDownColor(h.returnPct) }]}>{signed(h.returnPct)}</Text>
                              <Text style={[s.hTag, { color: h.volKept ? colors.amber : colors.textDim }]}>
                                거래량 평소 {multText(h.volVsBase)}{h.volKept == null ? '' : h.volKept ? ' 유지' : ' 이탈'}
                              </Text>
                            </>
                          )}
                        </View>
                      ))}
                    </View>
                  ))}
                  <View style={s.card}>
                    <Text style={s.cardTitle}>비교: 같은 시각 전 종목 평균 주가</Text>
                    {detail.baseline.map(b => (
                      <View key={b.label} style={s.hRow}>
                        <Text style={s.hLabel}>{b.label}</Text>
                        <Text style={[s.hRet, { color: upDownColor(b.avgReturnPct) }]}>{signed(b.avgReturnPct)}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </>
          ) : (
            <>
              <View style={[s.chipRow, { alignItems: 'center' }]}>
                <TextInput value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textDim} style={s.input} />
                <Text style={s.code}>~</Text>
                <TextInput value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textDim} style={s.input} />
                <TouchableOpacity onPress={loadSummary} disabled={loading} style={s.runBtn} activeOpacity={0.8}>
                  <Text style={s.runBtnText}>{loading ? '계산 중' : '조회'}</Text>
                </TouchableOpacity>
              </View>
              <View style={s.chipRow}>
                {BUCKETS.map(b => chip(bucket === b.value, b.label, () => setBucket(b.value), b.value))}
              </View>
              {summary && (
                <Text style={s.hint}>
                  {summary.from} ~ {summary.to} 중 기록 있는 {summary.days}일 · 선정 {summaryRows?.selections ?? 0}회(시각)
                </Text>
              )}
              {!summaryRows || summaryRows.selections === 0 ? (
                <Text style={s.hint}>{loading ? '계산 중...' : '이 기간에 선정된 종목이 없습니다.'}</Text>
              ) : (
                summaryRows.rows.map(r => (
                  <View key={r.label} style={s.card}>
                    <View style={s.hRow}>
                      <Text style={s.cardTitle}>{r.label}</Text>
                      <Text style={s.code}>표본 {r.samples.toLocaleString()}</Text>
                    </View>
                    <Text style={s.detail}>
                      평균 주가 <Text style={{ color: upDownColor(r.avgReturnPct), fontWeight: '700' }}>{signed(r.avgReturnPct, 3)}</Text>
                      {'  '}vs 전 종목 평균 주가 <Text style={{ color: upDownColor(r.baselineAvgReturnPct) }}>{signed(r.baselineAvgReturnPct, 3)}</Text>
                    </Text>
                    <Text style={s.detail}>
                      주가 상승 유지 {pctText(r.upRatioPct)} · 거래량 유지(평소 {summary?.keepMultiple ?? 2}배↑) {pctText(r.volKeptRatioPct)} · 둘 다 {pctText(r.bothKeptRatioPct)}
                    </Text>
                  </View>
                ))
              )}
              <Text style={[s.hint, { marginBottom: 32 }]}>
                평균 수익률이 "전 종목 평균"보다 높아야 선정 효과가 있다는 뜻입니다(그날 시장 흐름을 뺀 비교). 세금·수수료 미반영.
              </Text>
            </>
          )}
          <View style={{ height: 32 }} />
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
  hint:           { fontSize: 12, color: colors.textDim, marginTop: 8, marginBottom: 4 },
  chipRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chipRowNoWrap:  { flexDirection: 'row', gap: 6 },
  chip:           { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderDim },
  chipActive:     { backgroundColor: colors.tealDim, borderColor: colors.teal },
  chipText:       { fontSize: 12, fontWeight: '600', color: colors.textDim },
  chipTextActive: { color: colors.teal },
  card:           {
    backgroundColor: colors.bg, borderRadius: 10, borderWidth: 1, borderColor: colors.borderDim,
    padding: 12, marginTop: 8, gap: 4,
  },
  cardTitle:      { fontSize: 13, fontWeight: '700', color: colors.text },
  nameRow:        { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  rank:           { fontSize: 12, color: colors.textDim },
  name:           { fontSize: 14, fontWeight: '600', color: colors.text, flexShrink: 1 },
  code:           { fontSize: 11, color: colors.textDim },
  detail:         { fontSize: 11, color: colors.textDim, marginTop: 2 },
  hRow:           { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  hLabel:         { width: 52, fontSize: 12, color: colors.textSub },
  hRet:           { width: 64, fontSize: 13, fontWeight: '700' },
  hTag:           { fontSize: 11 },
  hDim:           { fontSize: 11, color: colors.textDim },
  input:          {
    width: 112, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderDim, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 7, fontSize: 12, color: colors.text,
  },
  runBtn:         { backgroundColor: colors.teal, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  runBtnText:     { color: colors.bg, fontSize: 12, fontWeight: '700' },
});
