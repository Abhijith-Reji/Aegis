import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Doctor {
  id: string;
  doctorName: string;
  specialization: string;
  availability: string;
}

export interface Appointment {
  id?: string;
  patientId: string;
  doctorId: string;
  appointmentDate: string;
  tokenNumber?: number;
  status?: string;
  doctorName?: string;
}

export interface Patient {
  id: string;
  patientName: string;
  mobileNumber?: string;
  userId?: string;
}

export interface Slot {
  tokenNumber: number;
  available: boolean;
  label: string;
}

@Injectable({ providedIn: 'root' })
export class AppointmentsService {
  private readonly http = inject(HttpClient);

  getDoctors() {
    return this.http.get<Doctor[]>('/api/doctors');
  }

  getAppointments(patientId?: string) {
    const url = patientId ? `/api/appointments?patientId=${patientId}` : '/api/appointments';
    return this.http.get<Appointment[]>(url);
  }

  bookAppointment(appointment: Appointment) {
    return this.http.post<Appointment>('/api/appointments', appointment);
  }

  getPatients() {
    return this.http.get<Patient[]>('/api/patients');
  }

  getAvailableSlots(doctorId: string, date: string) {
    return this.http.get<Slot[]>(`/api/doctors/${doctorId}/slots?date=${date}`);
  }
}
