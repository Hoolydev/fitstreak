import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Colors from '@/constants/colors';
import { GlassCard } from '@/components/GlassCard';
import { useApp } from '@/lib/context';
import { calculateTargets, UserProfile, getNotificationPrefs, saveNotificationPrefs, getAIKeys, saveAIKeys } from '@/lib/storage';
import {
  NotificationPrefs,
  DEFAULT_NOTIFICATION_PREFS,
  applyNotificationPrefs,
  requestNotificationPermissions,
} from '@/lib/notifications';

type Goal = 'cutting' | 'maintenance' | 'bulking';

const GOAL_INFO: Record<Goal, { label: string; desc: string; icon: string }> = {
  cutting: { label: 'Cutting', desc: '-15% calorias, 1.8g/kg proteína', icon: 'trending-down' },
  maintenance: { label: 'Manutenção', desc: 'Manter peso, 1.6g/kg proteína', icon: 'remove' },
  bulking: { label: 'Bulking', desc: '+10% calorias, 1.6g/kg proteína', icon: 'trending-up' },
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile, resetAllData } = useApp();

  const [cals, setCals] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [water, setWater] = useState('');
  const [steps, setSteps] = useState('');
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showOpenaiKey, setShowOpenaiKey] = useState(false);

  useEffect(() => {
    if (profile) {
      setCals(profile.targetCalories.toString());
      setProtein(profile.targetProtein.toString());
      setCarbs(profile.targetCarbs.toString());
      setFat(profile.targetFat.toString());
      setWater(profile.targetWater.toString());
      setSteps(profile.targetSteps.toString());
    }
    getNotificationPrefs().then(p => {
      if (p) setNotifPrefs(p);
    });
    getAIKeys().then(keys => {
      if (keys) {
        setGeminiKey(keys.geminiKey);
        setOpenaiKey(keys.openaiKey);
      }
    });
  }, [profile]);

  const updateNotifPrefs = async (patch: Partial<NotificationPrefs>) => {
    const granted = await requestNotificationPermissions();
    if (!granted && (patch.checkInEnabled || patch.hydrationEnabled)) {
      Alert.alert(
        'Permissão necessária',
        'Por favor, permita notificações nas configurações do seu dispositivo para ativar os lembretes.'
      );
      return;
    }
    const updated = { ...notifPrefs, ...patch };
    setNotifPrefs(updated);
    await saveNotificationPrefs(updated);
    await applyNotificationPrefs(updated);
  };

  if (!profile) return null;

  const switchGoal = async (goal: Goal) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const targets = calculateTargets({ ...profile, goal });
    const updated: UserProfile = {
      ...profile,
      goal,
      targetCalories: targets.targetCalories || profile.targetCalories,
      targetProtein: targets.targetProtein || profile.targetProtein,
      targetCarbs: targets.targetCarbs || profile.targetCarbs,
      targetFat: targets.targetFat || profile.targetFat,
    };
    await setProfile(updated);
    setCals(updated.targetCalories.toString());
    setProtein(updated.targetProtein.toString());
    setCarbs(updated.targetCarbs.toString());
    setFat(updated.targetFat.toString());
  };

  const saveCustomTargets = async () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updated: UserProfile = {
      ...profile,
      targetCalories: parseInt(cals) || profile.targetCalories,
      targetProtein: parseInt(protein) || profile.targetProtein,
      targetCarbs: parseInt(carbs) || profile.targetCarbs,
      targetFat: parseInt(fat) || profile.targetFat,
      targetWater: parseFloat(water) || profile.targetWater,
      targetSteps: parseInt(steps) || profile.targetSteps,
    };
    await setProfile(updated);
  };

  const handleResetData = () => {
    Alert.alert(
      'Redefinir todos os dados',
      'Isso irá excluir permanentemente seu perfil, refeições, treinos, check-ins e todo o histórico. Esta ação não pode ser desfeita.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Redefinir',
          style: 'destructive',
          onPress: async () => {
            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            await resetAllData();
          },
        },
      ]
    );
  };

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8 + webTopInset, paddingBottom: 100 + (Platform.OS === 'web' ? 34 : 0) }]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.title}>Configurações</Text>

        <GlassCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.profileIcon}>
              <Ionicons name="person" size={24} color={Colors.dark.accent} />
            </View>
            <View>
              <Text style={styles.profileText}>
                {profile.sex === 'male' ? 'Masculino' : 'Feminino'}, {profile.age} anos
              </Text>
              <Text style={styles.profileSub}>
                {profile.height}cm, {profile.weight}kg
              </Text>
            </View>
          </View>
        </GlassCard>

        <Text style={styles.sectionTitle}>Objetivo</Text>
        <View style={styles.goalOptions}>
          {(Object.keys(GOAL_INFO) as Goal[]).map(g => (
            <Pressable
              key={g}
              onPress={() => switchGoal(g)}
              style={[styles.goalBtn, profile.goal === g && styles.goalBtnActive]}
            >
              <Ionicons
                name={GOAL_INFO[g].icon as any}
                size={22}
                color={profile.goal === g ? Colors.dark.accent : Colors.dark.textSecondary}
              />
              <Text style={[styles.goalLabel, profile.goal === g && styles.goalLabelActive]}>
                {GOAL_INFO[g].label}
              </Text>
              <Text style={styles.goalDesc}>{GOAL_INFO[g].desc}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Ajustar Metas</Text>
        <GlassCard style={styles.targetsCard}>
          <TargetRow label="Calorias" value={cals} onChangeText={setCals} unit="kcal" />
          <TargetRow label="Proteína" value={protein} onChangeText={setProtein} unit="g" />
          <TargetRow label="Carboidratos" value={carbs} onChangeText={setCarbs} unit="g" />
          <TargetRow label="Gordura" value={fat} onChangeText={setFat} unit="g" />
          <TargetRow label="Água" value={water} onChangeText={setWater} unit="L" />
          <TargetRow label="Passos" value={steps} onChangeText={setSteps} unit="passos" />
          <Pressable
            onPress={saveCustomTargets}
            style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="checkmark" size={18} color="#000" />
            <Text style={styles.saveBtnText}>Salvar</Text>
          </Pressable>
        </GlassCard>

        <Text style={styles.sectionTitle}>Metas de Água Rápidas</Text>
        <View style={styles.quickRow}>
          {[2.5, 3.0, 3.5].map(v => (
            <Pressable
              key={v}
              onPress={async () => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const updated = { ...profile, targetWater: v };
                await setProfile(updated);
                setWater(v.toString());
              }}
              style={[styles.quickBtn, profile.targetWater === v && styles.quickBtnActive]}
            >
              <Text style={[styles.quickBtnText, profile.targetWater === v && styles.quickBtnTextActive]}>
                {v}L
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Metas de Passos Rápidas</Text>
        <View style={styles.quickRow}>
          {[6000, 8000, 10000, 12000].map(v => (
            <Pressable
              key={v}
              onPress={async () => {
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const updated = { ...profile, targetSteps: v };
                await setProfile(updated);
                setSteps(v.toString());
              }}
              style={[styles.quickBtn, profile.targetSteps === v && styles.quickBtnActive]}
            >
              <Text style={[styles.quickBtnText, profile.targetSteps === v && styles.quickBtnTextActive]}>
                {v / 1000}k
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Notificações</Text>
        <GlassCard style={styles.notifCard}>
          <View style={styles.notifRow}>
            <View style={styles.notifInfo}>
              <Ionicons name="checkmark-circle-outline" size={20} color={Colors.dark.accent} />
              <View>
                <Text style={styles.notifTitle}>Check-in Diário</Text>
                <Text style={styles.notifDesc}>Lembrete às {String(notifPrefs.checkInHour).padStart(2, '0')}:{String(notifPrefs.checkInMinute).padStart(2, '0')}</Text>
              </View>
            </View>
            <Switch
              value={notifPrefs.checkInEnabled}
              onValueChange={v => updateNotifPrefs({ checkInEnabled: v })}
              trackColor={{ false: Colors.dark.surfaceBorder, true: Colors.dark.accentDim }}
              thumbColor={notifPrefs.checkInEnabled ? Colors.dark.accent : Colors.dark.textTertiary}
            />
          </View>

          {notifPrefs.checkInEnabled && (
            <View style={styles.notifTimeRow}>
              <Text style={styles.notifTimeLabel}>Hora</Text>
              <View style={styles.timePresets}>
                {([18, 19, 20, 21] as const).map(h => (
                  <Pressable
                    key={h}
                    onPress={() => updateNotifPrefs({ checkInHour: h, checkInMinute: 0 })}
                    style={[styles.timeChip, notifPrefs.checkInHour === h && styles.timeChipActive]}
                  >
                    <Text style={[styles.timeChipText, notifPrefs.checkInHour === h && styles.timeChipTextActive]}>
                      {h}:00
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <View style={[styles.notifRow, { borderTopWidth: 1, borderTopColor: Colors.dark.surfaceBorder, paddingTop: 16 }]}>
            <View style={styles.notifInfo}>
              <Ionicons name="water-outline" size={20} color={Colors.dark.water} />
              <View>
                <Text style={styles.notifTitle}>Lembretes de Hidratação</Text>
                <Text style={styles.notifDesc}>A cada {notifPrefs.hydrationIntervalHours}h · {notifPrefs.hydrationStartHour}:00–{notifPrefs.hydrationEndHour}:00</Text>
              </View>
            </View>
            <Switch
              value={notifPrefs.hydrationEnabled}
              onValueChange={v => updateNotifPrefs({ hydrationEnabled: v })}
              trackColor={{ false: Colors.dark.surfaceBorder, true: `${Colors.dark.water}40` }}
              thumbColor={notifPrefs.hydrationEnabled ? Colors.dark.water : Colors.dark.textTertiary}
            />
          </View>

          {notifPrefs.hydrationEnabled && (
            <View style={styles.notifTimeRow}>
              <Text style={styles.notifTimeLabel}>Intervalo</Text>
              <View style={styles.timePresets}>
                {[1, 2, 3, 4].map(h => (
                  <Pressable
                    key={h}
                    onPress={() => updateNotifPrefs({ hydrationIntervalHours: h })}
                    style={[styles.timeChip, notifPrefs.hydrationIntervalHours === h && styles.timeChipActive]}
                  >
                    <Text style={[styles.timeChipText, notifPrefs.hydrationIntervalHours === h && styles.timeChipTextActive]}>
                      {h}h
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </GlassCard>

        <Text style={styles.sectionTitle}>Integrações de IA</Text>
        <GlassCard style={styles.aiCard}>
          <Text style={styles.aiDesc}>Configure suas chaves de API para usar a análise de foto de alimentos e o assistente de IA.</Text>

          <View style={styles.aiKeyRow}>
            <Ionicons name="sparkles" size={16} color={Colors.dark.accent} />
            <Text style={styles.aiKeyLabel}>Gemini API Key</Text>
          </View>
          <View style={styles.aiInputRow}>
            <TextInput
              style={styles.aiInput}
              value={geminiKey}
              onChangeText={setGeminiKey}
              placeholder="AIza..."
              placeholderTextColor={Colors.dark.textTertiary}
              secureTextEntry={!showGeminiKey}
              autoCapitalize="none"
            />
            <Pressable onPress={() => setShowGeminiKey(v => !v)} hitSlop={8}>
              <Ionicons name={showGeminiKey ? 'eye-off' : 'eye'} size={20} color={Colors.dark.textTertiary} />
            </Pressable>
          </View>

          <View style={[styles.aiKeyRow, { marginTop: 12 }]}>
            <Ionicons name="logo-openai" size={16} color={Colors.dark.accent} />
            <Text style={styles.aiKeyLabel}>OpenAI API Key</Text>
          </View>
          <View style={styles.aiInputRow}>
            <TextInput
              style={styles.aiInput}
              value={openaiKey}
              onChangeText={setOpenaiKey}
              placeholder="sk-..."
              placeholderTextColor={Colors.dark.textTertiary}
              secureTextEntry={!showOpenaiKey}
              autoCapitalize="none"
            />
            <Pressable onPress={() => setShowOpenaiKey(v => !v)} hitSlop={8}>
              <Ionicons name={showOpenaiKey ? 'eye-off' : 'eye'} size={20} color={Colors.dark.textTertiary} />
            </Pressable>
          </View>

          <Pressable
            onPress={async () => {
              if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              await saveAIKeys({ geminiKey, openaiKey });
              Alert.alert('Salvo', 'Chaves de API salvas com sucesso.');
            }}
            style={({ pressed }) => [styles.saveBtn, { marginTop: 16 }, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="checkmark" size={18} color="#000" />
            <Text style={styles.saveBtnText}>Salvar Chaves</Text>
          </Pressable>
        </GlassCard>

        <Text style={styles.sectionTitle}>Zona de Perigo</Text>
        <GlassCard style={styles.dangerCard}>
          <View style={styles.dangerRow}>
            <View style={styles.dangerInfo}>
              <Text style={styles.dangerTitle}>Redefinir todos os dados</Text>
              <Text style={styles.dangerDesc}>Excluir permanentemente todos os seus dados e começar do zero</Text>
            </View>
            <Pressable
              onPress={handleResetData}
              style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="trash-outline" size={16} color="#fff" />
              <Text style={styles.resetBtnText}>Redefinir</Text>
            </Pressable>
          </View>
        </GlassCard>
      </ScrollView>
    </View>
  );
}

function TargetRow({ label, value, onChangeText, unit }: {
  label: string; value: string; onChangeText: (t: string) => void; unit: string;
}) {
  return (
    <View style={styles.targetRow}>
      <Text style={styles.targetLabel}>{label}</Text>
      <View style={styles.targetInputRow}>
        <TextInput
          style={styles.targetInput}
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
        />
        <Text style={styles.targetUnit}>{unit}</Text>
      </View>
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
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Rubik_700Bold',
    color: Colors.dark.text,
    marginBottom: 4,
  },
  profileCard: {
    marginBottom: 4,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.dark.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
  },
  profileSub: {
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
    marginTop: 8,
  },
  goalOptions: {
    gap: 10,
  },
  goalBtn: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    gap: 4,
  },
  goalBtnActive: {
    borderColor: Colors.dark.accent,
    backgroundColor: Colors.dark.accentDim,
  },
  goalLabel: {
    fontSize: 16,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.text,
    marginTop: 4,
  },
  goalLabelActive: {
    color: Colors.dark.accent,
  },
  goalDesc: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
  targetsCard: {
    gap: 0,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.dark.surfaceBorder,
  },
  targetLabel: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  targetInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  targetInput: {
    width: 80,
    height: 36,
    backgroundColor: Colors.dark.surface,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  targetUnit: {
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    width: 40,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.dark.accent,
  },
  saveBtnText: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: '#000',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.dark.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  quickBtnActive: {
    backgroundColor: Colors.dark.accentDim,
    borderColor: Colors.dark.accent,
  },
  quickBtnText: {
    fontSize: 15,
    fontFamily: 'Rubik_600SemiBold',
    color: Colors.dark.textSecondary,
  },
  quickBtnTextActive: {
    color: Colors.dark.accent,
  },
  notifCard: {
    gap: 0,
    paddingVertical: 8,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  notifInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  notifTitle: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  notifDesc: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginTop: 1,
  },
  notifTimeRow: {
    paddingBottom: 12,
    gap: 8,
  },
  notifTimeLabel: {
    fontSize: 12,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  timePresets: {
    flexDirection: 'row',
    gap: 8,
  },
  timeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
  },
  timeChipActive: {
    backgroundColor: Colors.dark.accentDim,
    borderColor: Colors.dark.accent,
  },
  timeChipText: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  timeChipTextActive: {
    color: Colors.dark.accent,
  },
  dangerCard: {
    marginBottom: 8,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dangerInfo: {
    flex: 1,
    gap: 2,
  },
  dangerTitle: {
    fontSize: 15,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.text,
  },
  dangerDesc: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#E53935',
  },
  resetBtnText: {
    fontSize: 14,
    fontFamily: 'Rubik_600SemiBold',
    color: '#fff',
  },
  aiCard: {
    gap: 4,
  },
  aiDesc: {
    fontSize: 12,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.textTertiary,
    marginBottom: 8,
    lineHeight: 18,
  },
  aiKeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  aiKeyLabel: {
    fontSize: 13,
    fontFamily: 'Rubik_500Medium',
    color: Colors.dark.textSecondary,
  },
  aiInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.dark.surfaceBorder,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  aiInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Rubik_400Regular',
    color: Colors.dark.text,
  },
});
