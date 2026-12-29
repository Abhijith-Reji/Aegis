export type UserRole = 'admin' | 'staff' | 'patient';
export type UserStatus = 'active' | 'inactive';
export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
export type AppointmentStatus = 'BOOKED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';
export type PatientGender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  patientId?: string;
  mrn?: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ClinicSettings {
  clinicName: string;
  clinicTimezone: string;
  maxAdvanceBookingDays: number;
  defaultConsultationNotice: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  qualifications: string;
  roomNumber: string;
  consultationFee: number;
  intervalMinutes: number;
  maxTokensPerSession: number;
  isActive: boolean;
}

export interface ScheduleRule {
  id?: string;
  doctorId: string;
  dayOfWeek: DayOfWeek;
  isActive: boolean;
  startTime: string;
  endTime: string;
  breakStartTime: string | null;
  breakEndTime: string | null;
  intervalMinutes: number | null;
  tokenLimit: number | null;
}

export interface HolidayBlock {
  id: string;
  scope: 'clinic' | 'doctor';
  doctorId: string | null;
  doctorName?: string | null;
  blockedDate: string;
  reason: string;
}

export interface Patient {
  id: string;
  mrn: string;
  userId?: string | null;
  fullName: string;
  phone: string;
  email?: string | null;
  dob?: string | null;
  gender?: PatientGender | null;
  bloodGroup?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  medicalNotes?: string | null;
  maritalStatus?: string | null;
  occupation?: string | null;
  nationality?: string | null;
}

export interface SlotItem {
  tokenNumber: number;
  slotTime: string;
  formattedTime: string;
  label: string;
  period: 'MORNING' | 'AFTERNOON';
  status: 'AVAILABLE' | 'BOOKED' | 'PAST';
  selectable: boolean;
}

export interface SlotAlternative {
  type: 'DATE' | 'DOCTOR';
  doctorId: string;
  doctorName: string;
  specialty: string;
  date: string;
  openTokens: number;
  firstAvailableLabel: string;
}

export interface DoctorSlotsResponse {
  doctor: Pick<
    Doctor,
    'id' | 'name' | 'specialty' | 'qualifications' | 'roomNumber' | 'consultationFee' | 'intervalMinutes'
  >;
  date: string;
  dayOfWeek: DayOfWeek;
  timezone: string;
  maxAdvanceBookingDays: number;
  isClosed: boolean;
  closedReason: string | null;
  isFull: boolean;
  breakWindow: { start: string; end: string; startTime: string; endTime: string } | null;
  totalTokens: number;
  availableTokens: number;
  slots: SlotItem[];
  alternatives: SlotAlternative[];
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  patientPhone: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  roomNumber: string;
  appointmentDate: string;
  tokenNumber: number;
  tokenLabel: string;
  slotTime: string;
  formattedTime: string;
  status: AppointmentStatus;
  notes?: string | null;
  cancelReason?: string | null;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  actorUserId: string | null;
  actorName: string | null;
  actorRole: UserRole | null;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DashboardSummary {
  role: UserRole;
  timezone: string;
  clinicName: string;
  today: string;
  // Admin/Staff
  kpis?: {
    todayTotal: number;
    checkedIn: number;
    waitingQueue: number;
    completed: number;
    cancelled: number;
    activeDoctors: number;
    totalDoctors: number;
  };
  queueLane?: Array<{
    id: string;
    patientName: string;
    doctorName: string;
    doctorSpecialty: string;
    tokenLabel: string;
    formattedTime: string;
    status: AppointmentStatus;
  }>;
  recentBookings?: Array<{
    id: string;
    patientName: string;
    doctorName: string;
    appointmentDate: string;
    tokenLabel: string;
    formattedTime: string;
    status: AppointmentStatus;
  }>;
  // Patient
  totalVisits?: number;
  upcomingCount?: number;
  nextAppointment?: {
    id: string;
    doctorId: string;
    doctorName: string;
    doctorSpecialty: string;
    roomNumber: string;
    appointmentDate: string;
    tokenLabel: string;
    formattedTime: string;
    status: AppointmentStatus;
  } | null;
  recentVisits?: Array<{
    id: string;
    doctorName: string;
    doctorSpecialty: string;
    appointmentDate: string;
    tokenLabel: string;
    formattedTime: string;
    status: AppointmentStatus;
  }>;
}
