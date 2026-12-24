import * as Haptics from 'expo-haptics';

// Getaran halus. Tidak pernah boleh bikin aplikasi error, jadi semua dibungkus aman.
let enabled = true;
export const setHaptics = (v) => {
  enabled = !!v;
};
const run = (fn) => {
  if (!enabled) return;
  try {
    Promise.resolve(fn()).catch(() => {});
  } catch (_e) {
    // perangkat tanpa motor getar
  }
};
export const hap = {
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => run(() => Haptics.selectionAsync()),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warn: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
