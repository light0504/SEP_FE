import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScheduleButton, useSchedulePalette } from './ScheduleControls';

export const LIST_PAGE_SIZE = 10;

interface Props {
  page: number;
  totalElements: number;
  totalPages: number;
  disabled?: boolean;
  onPageChange: (page: number) => void;
}

export function ListPagination({ page, totalElements, totalPages, disabled = false, onPageChange }: Props) {
  const palette = useSchedulePalette();
  if (totalElements === 0) return null;
  return <View style={styles.container}>
    <Text style={{ color: palette.muted }}>{page * LIST_PAGE_SIZE + 1}–{Math.min((page + 1) * LIST_PAGE_SIZE, totalElements)} / {totalElements}</Text>
    {totalPages > 1 ? <View style={styles.row}>
      <ScheduleButton title="Trước" secondary disabled={disabled || page === 0} onPress={() => onPageChange(page - 1)} />
      <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>{page + 1} / {totalPages}</Text>
      <ScheduleButton title="Sau" secondary disabled={disabled || page + 1 >= totalPages} onPress={() => onPageChange(page + 1)} />
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 12, marginTop: 4, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
