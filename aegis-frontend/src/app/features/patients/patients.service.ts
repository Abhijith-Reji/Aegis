import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Patient {
  id: string;
  patientName: string;
  mobileNumber?: string;
  gender?: string;
  age?: number;
  dob?: string;
  bloodGroup?: string;
  address?: string;
  email?: string;
  emergencyContact?: string;
  maritalStatus?: string;
  occupation?: string;
  nationality?: string;
  userId?: string;
  createdAt?: string;
}

@Injectable({ providedIn: 'root' })
export class PatientsService {
  private readonly http = inject(HttpClient);

  getPatients() {
    return this.http.get<Patient[]>('/api/patients');
  }

  createPatient(patient: Partial<Patient>) {
    return this.http.post<Patient>('/api/patients', patient);
  }
}
