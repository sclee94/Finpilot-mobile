import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Alert } from 'react-native';
import { colors } from '../constants/colors';
import { getSymbolName } from '../constants/symbolNames';
import { recommendStrengthInfo } from '../api/symbolApi';
import {
  getPremarketConfig, getPremarketOrders, getPremarketRounds, pctFrom, PREMARKET_STATUS_LABEL, roundName, updatePremarketConfig,
} from '../api/premarketApi';
import type { PremarketOrder, PremarketRounds } from '../types';

const signed = (v: number | null) => (v == null ? '-' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`);
const upDownColor = (v: number | null) => (v == null ? colors.textDim : v >= 0 ? colors.rose : colors.sky);
const won = (v: number | null | undefined) => (v == null ? '-' : Number(v).toLocaleString('ko-KR'));

const RATIO_FIELDS = [
  { key: 'ratioMedium', label: '중' },
  { key: 'ratioStrong', label: '강' },
  { key: 'ratioVeryStrong', label: '매우강' },
] as const;
type RatioKey = typeof RATIO_FIELDS[number]['key'];
// 2026-11-29: 중(MEDIUM)은 예약 대상에서 제외 — 값은 서버 호환용으로 그대로 보내고 화면에서만 숨긴다
const SHOWN_FIELDS = RATIO_FIELDS.filter(f => f.key !== 'ratioMedium');

/** 장전 시간외 매수(2026-11-27) — 세션탭 "추천세션 받기" 화면 아래쪽.
 * 아침 브리핑 상승 추천 중 강·매우강을 전일 종가(장전 시간외 08:30~08:40)로 사서 09:00 시가에 판다.
 * 실전 계좌 전용(예약주문 API에 모의투자용이 없음). 10시·종가는 "들고 갔다면" 비교용 기록만. */
export default function PremarketSection({ visible }: { visible: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [hasLiveKey, setHasLiveKey] = useState(true);
  const [ratios, setRatios] = useState<Record<RatioKey, string>>({ ratioMedium: '10', ratioStrong: '15', ratioVeryStrong: '20' });
  const [saving, setSaving] = useState(false);
  const [orders, setOrders] = useState<PremarketOrder[] | null | 'error'>(null);
  const [rounds, setRounds] = useState<PremarketRounds | null>(null);

  const loadOrders = useCallback(() => {
    setOrders(null);
    getPremarketOrders(14)
      .then((res) => setOrders(res.status < 400 ? (res.data ?? []) : 'error'))
      .catch(() => setOrders('error'));
    getPremarketRounds()
      .then((res) => setRounds(res.status < 400 && res.data ? res.data : null))
      .catch(() => setRounds(null));
  }, []);

  useEffect(() => {
    if (!visible) return;
    setLoaded(false);
    getPremarketConfig().then((res) => {
      if (res.status < 400 && res.data) {
        setEnabled(res.data.enabled === 1);
        setHasLiveKey(res.data.hasLiveKey !== false);
        setRatios({
          ratioMedium: String(Number(res.data.ratioMedium)),
          ratioStrong: String(Number(res.data.ratioStrong)),
          ratioVeryStrong: String(Number(res.data.ratioVeryStrong)),
        });
      }
    }).catch(() => {}).finally(() => setLoaded(true));
    loadOrders();
  }, [visible, loadOrders]);

  const ratioInvalid = SHOWN_FIELDS.some(f => {
    const s = ratios[f.key].trim();
    const v = Number(s);
    return s === '' || Number.isNaN(v) || v < 0 || v > 50;
  });

  const handleSave = async () => {
    if (saving) return;
    if (ratioInvalid) {
      Alert.alert('확인', '비율은 0~50% 사이로 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      const res = await updatePremarketConfig({
        enabled: enabled ? 1 : 0,
        ratioMedium: Number(ratios.ratioMedium),
        ratioStrong: Number(ratios.ratioStrong),
        ratioVeryStrong: Number(ratios.ratioVeryStrong),
      });
      if (res.status < 400) Alert.alert('완료', res.message || '저장되었습니다.');
      else Alert.alert('오류', res.message || '저장에 실패했습니다.');
    } catch {
      Alert.alert('오류', '서버 연결에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const list = Array.isArray(orders) ? orders : [];
  const filled = list.filter(o => o.filledQty > 0);
  const sold = filled.filter(o => o.sellPrice != null && o.prevClose != null);
  const avgRealized = sold.length
    ? sold.reduce((a, o) => a + (pctFrom(o.prevClose, o.sellPrice) ?? 0), 0) / sold.length : null;
  const submitted = list.filter(o => !['ORDER_FAILED', 'PLANNED', 'RESERVED', 'ORDERED'].includes(o.status));

  return (
    <View style={s.box}>
      <Text style={s.title}>장전 시간외 매수 <Text style={{ color: colors.rose, fontSize: 12 }}>실전 전용</Text></Text>
      <Text style={s.desc}>
        상승 추천 중 강·매우강 종목을 전일 종가로 장전 시간외(08:30~08:40)에 사서, 체결된 수량은 09:00 시가에 바로 팝니다.
        07:30 전에 추천이 오면 예약주문, 늦으면 08:20에 주문합니다.
      </Text>
      <Text style={s.desc}>
        추천은 전날 저녁·02시·07시에 다시 점검됩니다. 재점검 결과가 매우강이면 같은 비율로 1번 추가 예약하고, 매수 금지나 중·약으로 내려가면 그 종목 예약을 취소합니다.
      </Text>
      <Text style={s.desc}>전일 종가에 팔려는 물량이 있어야 체결돼서 주문해도 안 사질 수 있습니다. 10시·종가는 "들고 갔다면" 비교용 기록입니다.</Text>

      {!loaded ? (
        <ActivityIndicator color={colors.teal} style={{ alignSelf: 'flex-start', marginVertical: 8 }} />
      ) : (
        <>
          <TouchableOpacity
            onPress={() => (hasLiveKey || enabled) && setEnabled(v => !v)}
            style={[s.pill, enabled ? s.pillOn : s.pillOff, !hasLiveKey && !enabled && { opacity: 0.4 }]}
            activeOpacity={0.7}
          >
            <Text style={[s.pillText, { color: enabled ? colors.teal : colors.textDim }]}>사용 {enabled ? 'ON' : 'OFF'}</Text>
          </TouchableOpacity>
          {!hasLiveKey && <Text style={[s.desc, { color: colors.amber, marginTop: 6 }]}>실전투자 KIS 키와 계좌를 먼저 등록해야 켤 수 있습니다.</Text>}

          <Text style={s.label}>종목당 매수 금액 (주문가능현금 대비 %, 0이면 안 삼)</Text>
          <View style={s.ratioRow}>
            {SHOWN_FIELDS.map(f => (
              <View key={f.key} style={{ flex: 1 }}>
                <Text style={s.ratioLabel}>{f.label}</Text>
                <View style={s.inputWrap}>
                  <TextInput
                    value={ratios[f.key]}
                    onChangeText={(t) => setRatios(r => ({ ...r, [f.key]: t.replace(/[^0-9.]/g, '') }))}
                    keyboardType="decimal-pad"
                    style={s.input}
                    placeholderTextColor={colors.textDim}
                  />
                  <Text style={s.unit}>%</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={[s.desc, { marginTop: 6 }]}>합계가 주문가능현금을 넘으면 매우강 → 강 순서로 채우고 나머지는 사지 않습니다.</Text>

          <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.8}>
            {saving ? <ActivityIndicator color={colors.bg} /> : <Text style={s.saveText}>장전 매수 설정 저장</Text>}
          </TouchableOpacity>
        </>
      )}

      {rounds && rounds.symbols.length > 0 ? (
        <>
          <Text style={s.label}>추천 회차 · 거래일 {rounds.tradeDate.slice(5)}</Text>
          {rounds.symbols.map(r => (
            <Text key={r.symbol} style={s.desc}>
              <Text style={{ color: colors.text }}>{getSymbolName(r.symbol)}</Text>
              <Text style={{ color: r.latest.direction === 'DOWN' ? colors.sky : colors.textDim }}>  {r.summary || '-'}</Text>
            </Text>
          ))}
        </>
      ) : null}

      <View style={s.historyHeader}>
        <Text style={s.label}>최근 14일 기록</Text>
        <TouchableOpacity onPress={loadOrders}><Text style={s.refresh}>새로고침</Text></TouchableOpacity>
      </View>
      {orders === null ? (
        <ActivityIndicator color={colors.teal} style={{ alignSelf: 'flex-start' }} />
      ) : orders === 'error' ? (
        <Text style={[s.desc, { color: colors.rose }]}>기록을 불러오지 못했습니다.</Text>
      ) : list.length === 0 ? (
        <Text style={s.desc}>아직 기록이 없습니다.</Text>
      ) : (
        <>
          <Text style={s.desc}>
            체결 {filled.length}/{submitted.length}건
            {avgRealized != null ? ` · 시가 매도 평균 ${signed(avgRealized)} (세금·수수료 약 0.26% 전)` : ''}
          </Text>
          {list.map(o => {
            const sellPct = pctFrom(o.prevClose, o.sellPrice ?? o.openPrice);
            const p10 = pctFrom(o.prevClose, o.price1000);
            const pC = pctFrom(o.prevClose, o.priceClose);
            const bad = ['ORDER_FAILED', 'SELL_FAILED', 'SELL_UNCONFIRMED'].includes(o.status);
            return (
              <View key={o.id} style={s.row}>
                <View style={s.rowTop}>
                  <Text style={s.rowDate}>{o.tradeDate.slice(5)}</Text>
                  <Text style={s.rowName} numberOfLines={1}>{o.symbolName ?? getSymbolName(o.symbol)}</Text>
                  <Text style={{ color: colors.amber, fontSize: 12 }}>{recommendStrengthInfo(o.strength).label}{o.leg === 2 ? ' · 추가' : ''}</Text>
                  <Text style={[s.rowStatus, bad && { color: colors.rose }]}>{PREMARKET_STATUS_LABEL[o.status] ?? o.status}</Text>
                </View>
                <View style={s.rowBottom}>
                  <Text style={s.rowCell}>체결 {o.filledQty}/{o.orderQty} · 매수 {won(o.prevClose)}{o.roundLabel ? ` · ${roundName(o.roundLabel)} 예약` : ''}</Text>
                  <Text style={[s.rowCell, { color: upDownColor(sellPct) }]}>시가 {signed(sellPct)}{o.sellPrice == null && sellPct != null ? '*' : ''}</Text>
                  <Text style={[s.rowCell, { color: upDownColor(p10) }]}>10시 {signed(p10)}</Text>
                  <Text style={[s.rowCell, { color: upDownColor(pC) }]}>종가 {signed(pC)}</Text>
                </View>
                {o.note && o.status !== 'SOLD'
                  ? <Text style={[s.desc, { color: bad ? colors.rose : colors.textDim, marginTop: 2 }]}>{o.note}</Text> : null}
              </View>
            );
          })}
          <Text style={[s.desc, { marginTop: 6 }]}>수익률은 매수가(전일 종가) 기준. * = 체결이 없어 시가로 계산한 참고값</Text>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box:           { marginTop: 24, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderDim, backgroundColor: colors.surface },
  title:         { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 6 },
  desc:          { fontSize: 12, color: colors.textDim, lineHeight: 18, marginBottom: 4 },
  label:         { fontSize: 13, color: colors.textSub, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  pill:          { marginTop: 8, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  pillOn:        { borderColor: colors.teal, backgroundColor: colors.tealDim },
  pillOff:       { borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  pillText:      { fontSize: 14, fontWeight: '600' },
  ratioRow:      { flexDirection: 'row', gap: 8 },
  ratioLabel:    { fontSize: 12, color: colors.textDim, marginBottom: 4 },
  inputWrap:     { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surfaceAlt, paddingHorizontal: 10 },
  input:         { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 8 },
  unit:          { color: colors.textDim, fontSize: 13 },
  saveBtn:       { marginTop: 14, backgroundColor: colors.teal, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  saveText:      { color: colors.bg, fontSize: 15, fontWeight: '700' },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refresh:       { color: colors.textDim, fontSize: 12, marginTop: 6 },
  row:           { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderDim },
  rowTop:        { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowDate:       { color: colors.textDim, fontSize: 12 },
  rowName:       { color: colors.text, fontSize: 13, flexShrink: 1 },
  rowStatus:     { marginLeft: 'auto', color: colors.textSub, fontSize: 12 },
  rowBottom:     { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  rowCell:       { color: colors.textSub, fontSize: 12 },
});
