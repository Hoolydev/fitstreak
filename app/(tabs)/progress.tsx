import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle as SvgCircle, Line } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { getDateKey } from '@/lib/storage';

type Period = '7d' | '30d';
type Metric = 'calories' | 'protein' | 'weight' | 'water';

const METRICS: { key: Metric; label: string; color: string; unit: string }[] = [
  { key: 'calories', label: 'Calories', color: Colors.dark.accent, unit: 'kcal' },
  { key: 'protein', label: 'Protein', color: Colors.dark.protein, unit: 'g' },
  { key: 'weight', label: 'Weight', color: Colors.dark.streak, unit: 'kg' },
  { key: 'water', label: 'Water', color: Colors.dark.water, unit: 'L' },
];

function SimpleChart({ data, color, width, height }: { data: number[]; color: string; width: number; height: number }) {
  if (data.length < 2) {
    return (
      <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: Colors.dark.textTertiary, fontFamily: 'Rubik_400Regular', fontSize: 13 }}>
          Not enough data yet
        </Text>
      </View>
    );
  }

  const padding = { top: 10, bottom: 20, left: 10, right: 10 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const minVal = Math.min(...data) * 0.95;
  const maxVal = Math.max(...data) * 1.05;
  const range = maxVal - minVal || 1;

  const points = data.map((v, i) => ({
    x: padding.left + (i / (data.length - 1)) * chartW,
    y: padding.top + chartH - ((v - minVal) / range) * chartH,
  }));

  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cpx1 = prev.x + (curr.x - prev.x) * 0.4;
    const cpx2 = curr.x - (curr.x - prev.x) * 0.4;
    pathD += ` C ${cpx1} ${prev.y}, ${cpx2} ${curr.y}, ${curr.x} ${curr.y}`;
  }

  return (
    <Svg width={width} height={height}>
      <Line x1={padding.left} y1={padding.top} x2={padding.left} y2={padding.top + chartH} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
      <Line x1={padding.left} y1={padding.top + chartH} x2={padding.left + chartW} y2={padding.top + chartH} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
      <Path d={pathD} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      {points.map((p, i) => (
        <SvgCircle key={i} cx={p.x} cy={p.y} r={3} fill={color} />
      ))}
    </Svg>
  );
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { allMeals, allCheckins, workouts, profile } = useApp();
  const [period, setPeriod] = useState<Period>('7d');
  const [metric, setMetric] = useState<Metric>('calories');

  const days = period === '7d' ? 7 : 30;
  const chartWidth = Dimensions.get('window').width - 64;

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
          return allMeals
            .filter(m => m.date === date)
            .reduce((s, m) => s + m.food.calories * m.servings, 0);
        case 'protein':
          return allMeals
            .filter(m => m.date === date)
            .reduce((s, m) => s + m.food.protein * m.servings, 0);
        case 'weight': {
          const c = allCheckins.find(ch => ch.date === date);
          return c?.weight || 0;
        }
        case 'water': {
          return 0;
        }
        default:
          return 0;
      }
    });
  }, [dateKeys, metric, allMeals, allCheckins]);

  const filteredData = chartData.filter(v => v > 0);
  const avg = filteredData.length > 0 ? Math.round(filteredData.reduce((a, b) => a + b, 0) / filteredData.length) : 0;
  const currentMetric = METRICS.find(m => m.key === metric)!;

  const totalWorkouts = workouts.filter(w => dateKeys.includes(w.date)).length;
  const totalCheckins = allCheckins.filter(c => dateKeys.includes(c.date)).length;
  const avgCompletion = totalCheckins > 0
    ? Math.round(allCheckins.filter(c => dateKeys.includes(c.date)).reduce((s, c) => {
        const done = [c.workout, c.proteinHit, c.caloriesOnTarget, c.waterGoal, c.stepsGoal, c.sleep].filter(Boolean).length;
        return s + (done / 6) * 100;
      }, 0) / totalCheckins)
    : 0;

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.title}>Progress</Text>

        <View style={styles.periodRow}>
          {(['7d', '30d'] as Period[]).map(p => (
            <Pressable
              key={p}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setPeriod(p);
              }}
              style={[styles.periodBtn, period === p && styles.periodBtnActive]}
            >
              <Text style={[styles.periodText, period === p && styles.periodTextActive]}>
                {p === '7d' ? '7 Days' : '30 Days'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.metricRow}>
          {METRICS.map(m => (
            <Pressable
              key={m.key}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setMetric(m.key);
              }}
              style={[styles.metricBtn, metric === m.key && { backgroundColor: m.color + '20', borderColor: m.color }]}
            >
              <Text style={[styles.metricText, metric === m.key && { color: m.color }]}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <GlassCard style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>{currentMetric.label}</Text>
            <Text style={[styles.chartAvg, { color: currentMetric.color }]}>
              Avg: {avg} {currentMetric.unit}
            </Text>
          </View>
          <SimpleChart
            data={metric === 'weight' ? chartData.map(v => v || 0) : chartData}
            color={currentMetric.color}
            width={chartWidth}
            height={180}
          />
        </GlassCard>

        <View style={styles.statsRow}>
          <GlassCard style={styles.statCard}>
            <Ionicons name="barbell" size={24} color={Colors.dark.protein} />
            <Text style={styles.statValue}>{totalWorkouts}</Text>
            <Text style={styles.statLabel}>Workouts</Text>
          </GlassCard>
          <GlassCard style={styles.statCard}>
            <Ionicons name="checkbox" size={24} color={Colors.dark.accent} />
            <Text style={styles.statValue}>{totalCheckins}</Text>
            <Text style={styles.statLabel}>Check-ins</Text>
          </GlassCard>
          <GlassCard style={styles.statCard}>
            <Ionicons name="trending-up" size={24} color={Colors.dark.warning} />
            <Text style={styles.statValue}>{avgCompletion}%</Text>
            <Text style={styles.statLabel}>Avg Score</Text>
          </GlassCard>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  scroll: {
    paddingHorizontal: 16,
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  periodBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  periodBtnActive: {
    backgroundColor: Colors.dark.accentDim,
    borderColor: Colors.dark.accent,
  },
  periodText: {
    fontSize: 14,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  periodTextActive: {
    color: Colors.dark.accent,
  },
  metricRow: {
    flexDirection: 'row',
    gap: 6,
  },
  metricBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    alignItems: 'center',
  },
  metricText: {
    fontSize: 12,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  chartCard: {
    gap: 12,
    paddingVertical: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  chartAvg: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 16,
  },
  statValue: {
    fontSize: 22,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
});
