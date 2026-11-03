import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { CalendarDatePicker } from './CalendarDatePicker';
import { formatCalendarDate } from '../utils/calendarDate';
import { darkPalette } from '../theme/darkPalette';
import { colors } from '../theme/colors';

export function useSchedulePalette() { const { isDarkMode } = useAppContext(); return isDarkMode ? darkPalette : { background: '#F2F4F8', surface: colors.white, text: colors.ink, muted: colors.muted, border: colors.line, input: '#F7F9F8' }; }
export function ScheduleButton({ title, onPress, disabled = false, secondary = false }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const palette = useSchedulePalette();
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[scheduleStyles.button, secondary && { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1 }, disabled && { opacity: 0.5 }]}><Text style={[scheduleStyles.buttonText, secondary && { color: palette.text }]}>{title}</Text></TouchableOpacity>;
}
export function ScheduleSelect({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }) {
  const palette = useSchedulePalette(); const [open, setOpen] = useState(false);
  return <View style={scheduleStyles.field}><Text style={[scheduleStyles.label, { color: palette.muted }]}>{label}</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, expanded: open }} disabled={disabled} onPress={() => setOpen(true)} style={[scheduleStyles.control, { backgroundColor: palette.surface, borderColor: palette.border }, disabled && { opacity: 0.5 }]}><Text style={[scheduleStyles.controlText, { color: palette.text }]}>{options.find(option => option.value === value)?.label || 'Chọn'}</Text><Text style={{ color: palette.muted }}>⌄</Text></TouchableOpacity>
    <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}><View style={scheduleStyles.modalRoot}>
      <Pressable accessibilityRole="button" accessibilityLabel="Đóng lựa chọn" style={scheduleStyles.scrim} onPress={() => setOpen(false)} />
      <View accessibilityViewIsModal style={[scheduleStyles.sheet, { backgroundColor: palette.surface }]}><View style={scheduleStyles.row}><Text style={[scheduleStyles.title, { color: palette.text }]}>{label}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Đóng" onPress={() => setOpen(false)} style={{ padding: 12 }}><Text style={{ color: palette.text, fontSize: 24 }}>×</Text></TouchableOpacity></View>
        <ScrollView>{options.map(option => <TouchableOpacity key={option.value} accessibilityRole="button" accessibilityState={{ selected: option.value === value }} onPress={() => { onChange(option.value); setOpen(false); }} style={[scheduleStyles.option, { borderColor: palette.border }]}><Text style={{ color: option.value === value ? colors.green : palette.text, fontSize: 15 }}>{option.label}</Text>{option.value === value ? <Text style={{ color: colors.green }}>✓</Text> : null}</TouchableOpacity>)}</ScrollView>
      </View>
    </View></Modal>
  </View>;
}
export function ScheduleDate({ label, value, minimum, onChange, disabled = false }: { label: string; value: string; minimum: string; onChange: (value: string) => void; disabled?: boolean }) {
  const palette = useSchedulePalette(); const { isDarkMode } = useAppContext(); const [open, setOpen] = useState(false);
  return <View style={scheduleStyles.field}><Text style={[scheduleStyles.label, { color: palette.muted }]}>{label}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel={label + ': ' + formatCalendarDate(value)} accessibilityState={{ disabled }} disabled={disabled} onPress={() => setOpen(true)} style={[scheduleStyles.control, { backgroundColor: palette.surface, borderColor: palette.border }]}><Text style={{ color: palette.text }}>{formatCalendarDate(value)}</Text><Text style={{ color: palette.muted }}>▦</Text></TouchableOpacity><CalendarDatePicker visible={open && !disabled} value={value} minimumDate={minimum} isDarkMode={isDarkMode} onClose={() => setOpen(false)} onSelect={date => { onChange(date); setOpen(false); }} /></View>;
}
export const scheduleStyles = StyleSheet.create({
  screen: { flex: 1 }, content: { padding: 20, paddingBottom: 32, gap: 12 }, card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
  title: { fontSize: 16, fontWeight: '700', flexShrink: 1 }, meta: { fontSize: 13, lineHeight: 21 }, label: { fontSize: 12, fontWeight: '700', marginBottom: 7 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, field: { marginBottom: 12 },
  control: { borderWidth: 1, borderRadius: 10, padding: 14, minHeight: 50, flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, controlText: { flex: 1, fontSize: 14 },
  button: { paddingHorizontal: 16, paddingVertical: 14, minHeight: 48, backgroundColor: colors.green, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  error: { color: colors.red, fontSize: 13, lineHeight: 21 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, chip: { minWidth: 40, minHeight: 42, padding: 10, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' }, scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.4)' }, sheet: { maxHeight: '75%', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 34 }, option: { paddingVertical: 16, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
});
