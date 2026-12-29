import {
  AttendanceRecord,
  AttendanceStatus,
  DeductionRule,
  JobProfile,
  LeaveCategory,
} from '../types';
import { getTodayDateId, pad2, shiftMonthKey } from './calculations';

export interface DemoDataset {
  jobs: JobProfile[];
  attendanceByJob: Record<string, Record<string, AttendanceRecord>>;
}

export function createDemoDataset(): DemoDataset {
  const todayId = getTodayDateId();
  const currentMonthKey = todayId.slice(0, 7);
  const todayDayNum = Number(todayId.slice(8, 10));

  const job1: JobProfile = {
    id: 'demo-job-1',
    companyName: 'Apex Tech Solutions',
    startDate: shiftMonthKey(currentMonthKey, -8) + '-01',
    defaultInTime: '08:30',
    defaultOutTime: '17:00',
    basicSalary: 145000,
    otHourlyRate: 1150,
    deductionRule: DeductionRule.STANDARD_30,
    fixedDailyDeduction: 4800,
    quotas: {
      annual: 14,
      casual: 7,
      medical: 7,
      shortLeave: 2,
    },
    createdAt: Date.now() - 1000000,
  };

  const job2: JobProfile = {
    id: 'demo-job-2',
    companyName: 'Lanka Cloud Systems',
    startDate: shiftMonthKey(currentMonthKey, -3) + '-01',
    defaultInTime: '09:00',
    defaultOutTime: '18:00',
    basicSalary: 95000,
    otHourlyRate: 850,
    deductionRule: DeductionRule.WORKING_22,
    fixedDailyDeduction: 4300,
    quotas: {
      annual: 14,
      casual: 7,
      medical: 7,
      shortLeave: 2,
    },
    createdAt: Date.now() - 500000,
  };

  const job1Records: Record<string, AttendanceRecord> = {};
  const job2Records: Record<string, AttendanceRecord> = {};

  // Populate past 5 months + current month up to yesterday for realistic 6-month trend
  for (let offset = -5; offset <= 0; offset++) {
    const mKey = shiftMonthKey(currentMonthKey, offset);
    const [y, m] = mKey.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const maxDay = offset === 0 ? Math.max(1, todayDayNum - 1) : daysInMonth;

    for (let day = 1; day <= maxDay; day++) {
      const d = new Date(y, m - 1, day);
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue; // Weekends off

      const dateId = `${mKey}-${pad2(day)}`;
      let status = AttendanceStatus.PRESENT;
      let leaveCategory: LeaveCategory | undefined;
      let inTime = '08:28';
      let outTime = day % 4 === 0 ? '18:15' : '17:05';
      const outings =
        day === 6
          ? [
              {
                id: `out-${dateId}-1`,
                outTime: '13:10',
                returnTime: '13:55',
                reason: 'Bank visit & lunch errand',
              },
            ]
          : day === 18
          ? [
              {
                id: `out-${dateId}-2`,
                outTime: '10:30',
                returnTime: '11:05',
                reason: 'Document notarization',
              },
            ]
          : [];
      let notes = day % 4 === 0 ? 'Sprint deployment & release support OT' : '';

      if (day === 12) {
        status = AttendanceStatus.HOLIDAY;
        inTime = '';
        outTime = '';
        notes = 'Public & Mercantile Holiday';
      } else if (day === 9 && offset !== -2) {
        status = AttendanceStatus.SHORT_LEAVE;
        inTime = '10:00';
        outTime = '17:00';
        notes = 'Morning clinic appointment';
      } else if (day === 15 && (offset === 0 || offset === -1 || offset === -3)) {
        status = AttendanceStatus.HALF_DAY_EVENING;
        leaveCategory = LeaveCategory.CASUAL;
        inTime = '08:30';
        outTime = '12:45';
        notes = 'Half day personal errand';
      } else if (day === 22 && (offset === -1 || offset === -4)) {
        status = AttendanceStatus.FULL_DAY_LEAVE;
        leaveCategory = offset === -4 ? LeaveCategory.NO_PAY : LeaveCategory.ANNUAL;
        inTime = '';
        outTime = '';
        notes = offset === -4 ? 'Extended family travel' : 'Annual leave day';
      } else if (offset === 0 && day === 4) {
        status = AttendanceStatus.FULL_DAY_LEAVE;
        leaveCategory = LeaveCategory.MEDICAL;
        inTime = '';
        outTime = '';
        notes = 'Medical rest day';
      }

      job1Records[dateId] = {
        dateId,
        status,
        leaveCategory,
        inTime,
        outTime,
        outings,
        notes,
        updatedAt: Date.now() - day * 10000,
      };
    }
  }

  // Add a few current-month logs for Job 2
  const [cy, cm] = currentMonthKey.split('-').map(Number);
  for (let day = 1; day <= Math.min(8, Math.max(1, todayDayNum - 1)); day++) {
    const d = new Date(cy, cm - 1, day);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const dateId = `${currentMonthKey}-${pad2(day)}`;
    job2Records[dateId] = {
      dateId,
      status: AttendanceStatus.PRESENT,
      inTime: '09:02',
      outTime: day % 2 === 0 ? '19:00' : '18:05',
      outings: [],
      notes: day % 2 === 0 ? 'Evening consultation shift' : '',
      updatedAt: Date.now() - day * 10000,
    };
  }

  return {
    jobs: [job1, job2],
    attendanceByJob: {
      [job1.id]: job1Records,
      [job2.id]: job2Records,
    },
  };
}
