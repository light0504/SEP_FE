import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSchedulePalette } from './ScheduleControls';
import type { ReminderSettings } from '../hooks/useTripReminders';

export function TripReminderSetting({ settings }: { settings: ReminderSettings }) {
  const palette = useSchedulePalette();
  const { preferences, ready, busy, update, error } = settings;
  const [minutes, setMinutes] = useState(String(preferences.minutes));
  useEffect(() => setMinutes(String(preferences.minutes)), [preferences.minutes]);
  function commit() {
    const value = Number(minutes);
    if (Number.isInteger(value) && value >= 1 && value <= 1440) {
      if (value !== preferences.minutes) void update({ ...preferences, minutes: value });
    } else setMinutes(String(preferences.minutes));
  }
  return <View style={[styles.container, { borderTopColor: palette.border }]}>
    <View style={styles.row}>
      <Text style={[styles.title,{color:palette.text}]}>Nhắc trước chuyến xe</Text>
      <Switch value={preferences.enabled} disabled={!ready||busy} onValueChange={enabled=>void update({...preferences,enabled})} trackColor={{true:'#1D6B4F'}} accessibilityLabel="Nhắc trước chuyến xe"/>
    </View>
    {preferences.enabled ? <View style={styles.row}>
      <Text style={{color:palette.text}}>Nhắc trước (phút)</Text>
      <TextInput value={minutes} onChangeText={setMinutes} onBlur={commit} onSubmitEditing={commit} keyboardType="number-pad" returnKeyType="done" maxLength={4} editable={!busy} accessibilityLabel="Số phút trước chuyến" style={[styles.input,{color:palette.text,borderColor:palette.border}]}/>
    </View> : null}
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>;
}
const styles=StyleSheet.create({
  container:{borderTopWidth:1,paddingVertical:8},
  row:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
  title:{fontSize:13,fontWeight:'700',flex:1},
  input:{width:76,borderWidth:1,borderRadius:8,paddingHorizontal:10,paddingVertical:8,textAlign:'center'},
  error:{fontSize:12,color:'#C34C4C',paddingVertical:6},
});
