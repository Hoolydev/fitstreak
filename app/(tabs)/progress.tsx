import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle as SvgCircle, Defs, LinearGradient as SvgGrad, Stop, Line, Text as SvgText } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { useApp } from '@/lib/context';
import { getDateKey } from '@/lib/storage';

type Period = '7d' | '30d' | '90d';
type Metric = 'weight' | 'calories' | 'water' | 'protein';

const METRICS: { key: Metric; label: string; unit: string }[] = [
  { key: 'weight', label: 'Peso', unit: 'kg' },
  { key: 'calories', label: 'Calorias', unit: 'kcal' },
  { key: 'water', label: 'Água', unit: 'L' },
  { key: 'protein', label: 'Proteína', unit: 'g' },
];

const DAY_LABELS_7 = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

// ─── Chart Component ─────────────────────────────────────────────────────────

function GlowChart({
  data,
  dates,
  width,
  height,
  period,
}: {
  data: number[];
  dates: string[];
  width: number;
  height: number;
  period: Period;
}) {
  const validData = data.filter(v => v > 0);
  if (validData.length < 2) {
    return (
      <View style={{ width, height: height + 28, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="bar-chart-outline" size={32} color={Colors.dark.textTertiary} />
        <Text style={{ color: Colors.dark.textTertiary, fontFamily: 'Rubik_400Regular', fontSize: 13, marginTop: 8 }}>
          Dados insuficientes
        </Text>
      </View>
    );
  }

  const pad = { top: 10, bottom: 28, left: 8, right: 8 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;
  const nonZero = data.filter(v => v > 0);
  const minVal = Math.min(...nonZero) * 0.97;
  const maxVal = Math.max(...nonZero) * 1.03;
  const range = maxVal - minVal || 1;

  const points = data.map((v, i) => ({
    x: pad.left + (i / (data.length - 1)) * chartW,
    y: v > 0 ? pad.top + chartH - ((v - minVal) / range) * chartH : -1,
    value: v,
  }));

  // Build smooth cubic bezier path (only through non-zero points)
  const validPoints = points.filter(p => p.y >= 0);
  let pathD = '';
  let fillD = '';
  if (validPoints.length >= 2) {
    pathD = `M ${validPoints[0].x} ${validPoints[0].y}`;
    for (let i = 1; i < validPoints.length; i++) {
      const prev = validPoints[i - 1];
      const curr = validPoints[i];
      const cpx1 = prev.x + (curr.x - prev.x) * 0.4;
      const cpx2 = curr.x - (curr.x - prev.x) * 0.4;
      pathD += ` C ${cpx1} ${prev.y}, ${cpx2} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    fillD = pathD + ` L ${validPoints[validPoints.length - 1].x} ${pad.top + chartH} L ${validPoints[0].x} ${pad.top + chartH} Z`;
  }

  // Day labels
  const labelStep = period === '7d' ? 1 : period === '30d' ? 5 : 15;
  const labelPoints = period === '7d'
    ? points.map((p, i) => ({ ...p, label: DAY_LABELS_7[new Date(dates[i] + 'T00:00:00').getDay() === 0 ? 6 : new Date(dates[i] + 'T00:00:00').getDay() - 1] }))
    : points.map((p, i) => ({ ...p, label: i % labelStep === 0 ? dates[i].slice(8) : '' }));

  const lastValid = [...validPoints].pop();

  return (
    <View>
      <Svg width={width} height={height + 28}>
        <Defs>
          <SvgGrad id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Colors.dark.accent} stopOpacity="0.25" />
            <Stop offset="1" stopColor={Colors.dark.accent} stopOpacity="0.0" />
          </SvgGrad>
        </Defs>

        {/* Horizontal grid lines */}
        {[0.25, 0.5, 0.75, 1].map(f => (
          <Line
            key={f}
            x1={pad.left}
            y1={pad.top + chartH * f}
            x2={pad.left + chartW}
            y2={pad.top + chartH * f}
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={1}
          />
        ))}

        {/* Filled area */}
        {fillD ? (
          <Path d={fillD} fill="url(#areaGrad)" />
        ) : null}

        {/* Glow line (thicker, lower opacity) */}
        {pathD ? (
          <Path d={pathD} fill="none" stroke={Colors.dark.accent} strokeWidth={6} strokeOpacity={0.15} strokeLinecap="round" />
        ) : null}

        {/* Main line */}
        {pathD ? (
          <Path d={pathD} fill="none" stroke={Colors.dark.accent} strokeWidth={2.5} strokeLinecap="round" />
        ) : null}

        {/* Last point dot */}
        {lastValid && (
          <>
            <SvgCircle cx={lastValid.x} cy={lastValid.y} r={6} fill={Colors.dark.accent} />
            <SvgCircle cx={lastValid.x} cy={lastValid.y} r={10} fill={Colors.dark.accent} fillOpacity={0.2} />
          </>
        )}

        {/* Day labels */}
        {labelPoints.map((p, i) => p.label ? (
          <SvgText
            key={i}
            x={p.x}
            y={height + 20}
            textAnchor="middle"
            fill={i === labelPoints.length - 1 ? Colors.dark.accent : 'rgba(255,255,255,0.35)'}
            fontSize={10}
            fontFamily="Rubik_500Medium"
          >
            {p.label}
          </SvgText>
        ) : null)}
      </Svg>
    </View>
  );
}

// ─── BMI Calculator ───────────────────────────────────────────────────────────

function getBMICategory(bmi: number): { label: string; color: string } {
  if (bmi < 18.5) return { label: 'Abaixo do peso', color: Colors.dark.carbs };
  if (bmi < 25) return { label: 'Saudável', color: '#22C55E' };
  if (bmi < 30) return { label: 'Sobrepeso', color: Colors.dark.warning };
  return { label: 'Obesidade', color: Colors.dark.danger };
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { allMeals, allCheckins, allWater, workouts, profile } = useApp();
  const [period, setPeriod] = useState<Period>('7d');
  const [metric, setMetric] = useState<Metric>('weight');

  const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const chartWidth = Dimensions.get('window').width - 48;

  const dateKeys = useMemo(() => {
    const keys: string[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      keys.push(getDateKey(d));
    }
    return keys;
  }, [days]);

  const chartData = useMemo(() => {
    return dateKeys.map(date => {
      switch (metric) {
        case 'calories':
          return allMeals.filter(m => m.date === date).reduce((s, m) => s + m.food.calories * m.servings, 0);
        case 'protein':
          return allMeals.filter(m => m.date === date).reduce((s, m) => s + m.food.protein * m.servings, 0);
        case 'weight': {
          const c = allCheckins.find(ch => ch.date === date);
          return c?.weight || 0;
        }
        case 'water': {
          const entry = allWater.find(w => w.date === date);
          return entry ? entry.amount : 0;
        }
        default:
          return 0;
      }
    });
  }, [dateKeys, metric, allMeals, allCheckins, allWater]);

  const validData = chartData.filter(v => v > 0);
  const avg = validData.length > 0
    ? Math.round(validData.reduce((a, b) => a + b, 0) / validData.length * 10) / 10
    : 0;
  const currentMetric = METRICS.find(m => m.key === metric)!;

  // Latest non-zero value for display
  const latestValue = [...chartData].reverse().find(v => v > 0) ?? 0;

  // Stats
  const totalWorkouts = workouts.filter(w => dateKeys.includes(w.date)).length;
  const totalCheckins = allCheckins.filter(c => dateKeys.includes(c.date)).length;

  // Trend (compare last half vs first half)
  const half = Math.floor(validData.length / 2);
  const firstHalfAvg = validData.slice(0, half).reduce((a, b) => a + b, 0) / (half || 1);
  const secondHalfAvg = validData.slice(half).reduce((a, b) => a + b, 0) / (validData.slice(half).length || 1);
  const trendPct = firstHalfAvg > 0
    ? Math.round(((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100)
    : 0;

  // BMI
  const latestWeight = [...allCheckins].reverse().find(c => c.weight)?.weight ?? profile?.weight;
  const bmi = latestWeight && profile?.height
    ? Math.round((latestWeight / ((profile.height / 100) ** 2)) * 10) / 10
    : null;
  const bmiInfo = bmi ? getBMICategory(bmi) : null;

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['rgba(255,107,44,0.10)', 'transparent']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.35 }}
      />

      <ScrollView
        contentContainerStyle={[styles.scroll, {
          paddingTop: insets.top + 16 + webTopInset,
          paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0),
        }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Progresso</Text>
            <Text style={styles.titleSub}>Análise detalhada</Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="calendar-outline" size={20} color={Colors.dark.textSecondary} />
          </View>
        </View>

        {/* Metric tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metricTabsRow}>
          {METRICS.map(m => (
            <Pressable
              key={m.key}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setMetric(m.key);
              }}
              style={[styles.metricTab, metric === m.key && styles.metricTabActive]}
            >
              <Text style={[styles.metricTabText, metric === m.key && styles.metricTabTextActive]}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Chart Card */}
        <View style={styles.chartCard}>
          {/* Card header */}
          <View style={styles.chartHeaderRow}>
            <View>
              <View style={styles.currentValueRow}>
                <Text style={styles.currentValue}>{latestValue > 0 ? latestValue.toFixed(metric === 'water' ? 1 : 0) : '—'}</Text>
                <Text style={styles.currentUnit}>{currentMetric.unit}</Text>
              </View>
              <Text style={styles.currentLabel}>{currentMetric.label.toUpperCase()} ATUAL</Text>
            </View>
            <View style={styles.periodBtns}>
              {(['7d', '30d', '90d'] as Period[]).map(p => (
                <Pressable
                  key={p}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setPeriod(p);
                  }}
                  style={[styles.periodBtn, period === p && styles.periodBtnActive]}
                >
                  <Text style={[styles.periodText, period === p && styles.periodTextActive]}>{p}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Chart */}
          <GlowChart
            data={chartData}
            dates={dateKeys}
            width={chartWidth}
            height={160}
            period={period}
          />
        </View>

        {/* Trend / motivation card */}
        {validData.length >= 4 && (
          <View style={styles.trendCard}>
            <View style={styles.trendIconWrap}>
              <Ionicons
                name={trendPct >= 0 ? 'trending-up' : 'trending-down'}
                size={18}
                color={trendPct >= 0 ? '#22C55E' : Colors.dark.danger}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.trendTitle}>
                {trendPct >= 0 ? 'Continue assim!' : 'Atenção!'}
              </Text>
              <Text style={styles.trendSub}>
                {Math.abs(trendPct)}% {trendPct >= 0 ? 'acima' : 'abaixo'} da média neste período.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.dark.textTertiary} />
          </View>
        )}

        {/* Bottom stats */}
        <View style={styles.statsGrid}>
          {/* Meta card */}
          <View style={styles.statCard}>
            <View style={styles.statIconRow}>
              <Ionicons name="flag-outline" size={14} color={Colors.dark.textTertiary} />
              <Text style={styles.statCardLabel}>META</Text>
            </View>
            <Text style={styles.statCardValue}>
              {metric === 'weight'
                ? `${profile?.weight ?? '—'} kg`
                : metric === 'calories'
                ? `${profile?.targetCalories ?? '—'} kcal`
                : metric === 'water'
                ? `${profile?.targetWater ?? '—'} L`
                : `${profile?.targetProtein ?? '—'} g`}
            </Text>
            <View style={styles.statCardBar}>
              <View style={[styles.statCardBarFill, {
                width: latestValue > 0 && profile
                  ? `${Math.min(100, (latestValue / (
                      metric === 'calories' ? profile.targetCalories :
                      metric === 'protein' ? profile.targetProtein :
                      metric === 'water' ? profile.targetWater :
                      profile.weight
                    )) * 100)}%`
                  : '30%',
              }]} />
            </View>
          </View>

          {/* BMI card */}
          <View style={styles.statCard}>
            <View style={styles.statIconRow}>
              <Ionicons name="body-outline" size={14} color={Colors.dark.textTertiary} />
              <Text style={styles.statCardLabel}>IMC</Text>
            </View>
            <Text style={[styles.statCardValue, bmiInfo && { color: bmiInfo.color }]}>
              {bmi ?? '—'}
            </Text>
            {bmiInfo && (
              <Text style={[styles.statCardSubVal, { color: bmiInfo.color }]}>{bmiInfo.label}</Text>
            )}
          </View>
        </View>

        {/* Summary stats row */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Ionicons name="barbell-outline" size={20} color={Colors.dark.accent} />
            <Text style={styles.summaryValue}>{totalWorkouts}</Text>
            <Text style={styles.summaryLabel}>Treinos</Text>
          </View>
          <View style={styles.summaryCard}>
            <Ionicons name="checkmark-circle-outline" size={20} color={Colors.dark.accent} />
            <Text style={styles.summaryValue}>{totalCheckins}</Text>
            <Text style={styles.summaryLabel}>Check-ins</Text>
          </View>
          <View style={styles.summaryCard}>
            <Ionicons name="stats-chart-outline" size={20} color={Colors.dark.accent} />
            <Text style={styles.summaryValue}>{avg > 0 ? avg : '—'}</Text>
            <Text style={styles.summaryLabel}>Média</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  scroll: { paddingHorizontal: 20, gap: 16 },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  title: { fontSize: 28, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  titleSub: { fontSize: 13, fontFamily: 'Rubik_400Regular', color: Colors.dark.textTertiary, marginTop: 2 },
  headerIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.dark.surface, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },

  // Metric tabs
  metricTabsRow: { gap: 8, paddingBottom: 4 },
  metricTab: {
    paddingHorizontal: 18, paddingVertical: 9, borderRadius: 22,
    backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  metricTabActive: { backgroundColor: Colors.dark.accent, borderColor: Colors.dark.accent },
  metricTabText: { fontSize: 14, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textSecondary },
  metricTabTextActive: { color: '#fff' },

  // Chart card
  chartCard: {
    backgroundColor: Colors.dark.surface, borderRadius: 24, padding: 20,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder, gap: 8,
  },
  chartHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  currentValueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  currentValue: { fontSize: 32, fontFamily: 'Rubik_700Bold', color: Colors.dark.text, lineHeight: 36 },
  currentUnit: { fontSize: 14, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary, marginBottom: 4 },
  currentLabel: {
    fontSize: 10, fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textTertiary, letterSpacing: 1, marginTop: 2,
  },
  periodBtns: { flexDirection: 'row', gap: 4 },
  periodBtn: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    backgroundColor: Colors.dark.card, borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  periodBtnActive: { backgroundColor: Colors.dark.accentDim, borderColor: Colors.dark.accent },
  periodText: { fontSize: 12, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textTertiary },
  periodTextActive: { color: Colors.dark.accent },

  // Trend card
  trendCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.dark.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  trendIconWrap: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: 'rgba(34,197,94,0.12)', alignItems: 'center', justifyContent: 'center',
  },
  trendTitle: { fontSize: 14, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  trendSub: { fontSize: 12, fontFamily: 'Rubik_400Regular', color: Colors.dark.textSecondary, marginTop: 1 },

  // Stats grid
  statsGrid: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1, backgroundColor: Colors.dark.surface, borderRadius: 18, padding: 16, gap: 6,
    borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  statIconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statCardLabel: {
    fontSize: 10, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textTertiary, letterSpacing: 1,
  },
  statCardValue: { fontSize: 22, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  statCardSubVal: { fontSize: 12, fontFamily: 'Rubik_600SemiBold' },
  statCardBar: {
    height: 3, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden',
  },
  statCardBarFill: { height: '100%', backgroundColor: Colors.dark.accent, borderRadius: 2 },

  // Summary row
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.dark.surface, borderRadius: 16, padding: 14,
    alignItems: 'center', gap: 6, borderWidth: 1, borderColor: Colors.dark.surfaceBorder,
  },
  summaryValue: { fontSize: 20, fontFamily: 'Rubik_700Bold', color: Colors.dark.text },
  summaryLabel: { fontSize: 10, fontFamily: 'Rubik_600SemiBold', color: Colors.dark.textTertiary, letterSpacing: 0.5 },
});
