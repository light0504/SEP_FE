import React from 'react';
import { Text,View } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { ScheduleSelect,ScheduleButton,scheduleStyles as styles } from './ScheduleControls';
export function SemesterFilter({disabled=false,allowAll=true}:{disabled?:boolean;allowAll?:boolean}){
 const {authSession,semesters,semesterId,selectSemester,semesterError,reloadSemesters}=useAppContext();
 if(!authSession)return null;
 return <View>{semesterError?<><Text accessibilityRole="alert" style={styles.error}>{semesterError}</Text><ScheduleButton title="Tải lại học kỳ" secondary onPress={reloadSemesters}/></>:<ScheduleSelect label="Học kỳ" value={semesterId} disabled={disabled||!semesters.length} options={[...(allowAll?[{value:'',label:'Tất cả học kỳ'}]:[]),...semesters.map(item=>({value:String(item.semesterId),label:item.name}))]} onChange={selectSemester}/>}</View>;
}