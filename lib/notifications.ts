import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ─── Setup ────────────────────────────────────────────────────────────────────

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('fitstreak', {
      name: 'Fit-Streak',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

// ─── Notification IDs ─────────────────────────────────────────────────────────

const CHECKIN_ID = 'fitstreak-checkin-daily';
const HYDRATION_PREFIX = 'fitstreak-hydration-';

// ─── Check-in Reminder ────────────────────────────────────────────────────────

export async function scheduleCheckInReminder(hour: number, minute: number): Promise<void> {
  if (Platform.OS === 'web') return;

  await cancelCheckInReminder();

  await Notifications.scheduleNotificationAsync({
    identifier: CHECKIN_ID,
    content: {
      title: "Daily Check-in ⚡",
      body: "How did today go? Log your check-in and keep your streak alive!",
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

export async function cancelCheckInReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(CHECKIN_ID).catch(() => {});
}

// ─── Hydration Reminders ──────────────────────────────────────────────────────

const HYDRATION_MESSAGES = [
  "Time to hydrate! 💧 Drink a glass of water.",
  "Water check! 💧 Stay on top of your hydration goal.",
  "Quick reminder to drink some water! 💧",
  "Hydration time! 💧 Your body will thank you.",
];

export async function scheduleHydrationReminders(
  intervalHours: number,
  startHour: number,
  endHour: number
): Promise<void> {
  if (Platform.OS === 'web') return;

  await cancelHydrationReminders();

  let msgIdx = 0;
  for (let h = startHour; h < endHour; h += intervalHours) {
    const hour = Math.floor(h);
    const minute = Math.round((h - hour) * 60);
    const id = `${HYDRATION_PREFIX}${hour}-${minute}`;

    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title: "Hydration Reminder 💧",
        body: HYDRATION_MESSAGES[msgIdx % HYDRATION_MESSAGES.length],
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
    msgIdx++;
  }
}

export async function cancelHydrationReminders(): Promise<void> {
  if (Platform.OS === 'web') return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const hydration = scheduled.filter(n => n.identifier.startsWith(HYDRATION_PREFIX));
  await Promise.all(hydration.map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

// ─── Apply full preferences ───────────────────────────────────────────────────

export interface NotificationPrefs {
  checkInEnabled: boolean;
  checkInHour: number;
  checkInMinute: number;
  hydrationEnabled: boolean;
  hydrationIntervalHours: number;
  hydrationStartHour: number;
  hydrationEndHour: number;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  checkInEnabled: false,
  checkInHour: 21,
  checkInMinute: 0,
  hydrationEnabled: false,
  hydrationIntervalHours: 2,
  hydrationStartHour: 8,
  hydrationEndHour: 22,
};

export async function applyNotificationPrefs(prefs: NotificationPrefs): Promise<void> {
  if (Platform.OS === 'web') return;

  if (prefs.checkInEnabled) {
    await scheduleCheckInReminder(prefs.checkInHour, prefs.checkInMinute);
  } else {
    await cancelCheckInReminder();
  }

  if (prefs.hydrationEnabled) {
    await scheduleHydrationReminders(
      prefs.hydrationIntervalHours,
      prefs.hydrationStartHour,
      prefs.hydrationEndHour
    );
  } else {
    await cancelHydrationReminders();
  }
}
