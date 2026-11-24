import React, { type PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSchedulePalette } from './ScheduleControls';

interface Props { title: string; busy?: boolean; onClose: () => void }

export function CrewSheet({ title, busy = false, onClose, children }: PropsWithChildren<Props>) {
  const palette = useSchedulePalette();
  const insets = useSafeAreaInsets();
  const close = () => { if (!busy) onClose(); };
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={styles.root}>
      <Pressable accessibilityRole="button" accessibilityLabel="Đóng bảng" disabled={busy} onPress={close} style={styles.scrim} />
      <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: palette.surface, paddingBottom: Math.max(20, insets.bottom + 12) }]}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{title}</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Đóng bảng" disabled={busy} onPress={close} style={styles.close}>
            <Text style={{ color: palette.text, fontSize: 26 }}>×</Text>
          </TouchableOpacity>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { maxHeight: '80%', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12, paddingBottom: 4 },
});
