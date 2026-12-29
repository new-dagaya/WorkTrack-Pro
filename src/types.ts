export enum AttendanceStatus {
  PRESENT = 'Present',
  FULL_DAY_LEAVE = 'Full Day Leave',
  HALF_DAY_MORNING = 'Half Day (Morning)',
  HALF_DAY_EVENING = 'Half Day (Evening)',
  SHORT_LEAVE = 'Short Leave',
  HOLIDAY = 'Holiday',
}

export enum LeaveCategory {
  ANNUAL = 'Annual',
  CASUAL = 'Casual',
  MEDICAL = 'Medical',
  NO_PAY = 'No Pay',
}

export enum DeductionRule {
  STANDARD_30 = 'standard_30', // Basic / 30 per day
  WORKING_22 = 'working_22',   // Basic / 22 per day
  FIXED_DAILY = 'fixed_daily', // Custom fixed LKR per day
}

export interface OutingPass {
  id: string;
  outTime: string;    // "HH:mm"
  returnTime: string; // "HH:mm"
  reason: string;
}

export interface AttendanceRecord {
  dateId: string; // "YYYY-MM-DD"
  status: AttendanceStatus;
  leaveCategory?: LeaveCategory;
  inTime: string;  // "HH:mm" or ""
  outTime: string; // "HH:mm" or ""
  outings: OutingPass[];
  notes: string;
  updatedAt: number;
}

export interface LeaveQuotas {
  annual: number;
  casual: number;
  medical: number;
  shortLeave: number; // monthly quota
}

export interface JobProfile {
  id: string;
  companyName: string;
  startDate: string;      // "YYYY-MM-DD"
  defaultInTime: string;  // "HH:mm"
  defaultOutTime: string; // "HH:mm"
  basicSalary: number;    // LKR
  otHourlyRate: number;   // LKR per hour
  deductionRule: DeductionRule;
  fixedDailyDeduction: number; // Used when deductionRule === FIXED_DAILY
  quotas: LeaveQuotas;
  createdAt: number;
}

export interface MonthlyStats {
  monthKey: string; // "YYYY-MM"
  monthLabel: string;
  workingDays: number;
  presentDays: number;
  halfDays: number;
  shortLeaveCount: number;
  fullLeaveDays: number;
  holidayDays: number;
  totalOutingMinutes: number;
  otMinutes: number;
  otPay: number;
  deductions: number;
  estimatedNetSalary: number;
  annualUsed: number;
  casualUsed: number;
  medicalUsed: number;
  noPayDays: number;
}

export type ThemeMode = 'dark' | 'light';
export type ActiveTab = 'dashboard' | 'attendance';
