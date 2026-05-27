import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AppointmentsService, Doctor, Appointment, Patient, Slot } from './appointments.service';
import { SettingsService } from '../settings/settings.service';
import { AuthService } from '../../core/auth/auth.service';

import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    ReactiveFormsModule,
    CardModule, 
    TableModule, 
    ButtonModule, 
    SelectModule, 
    DatePickerModule,
    TagModule,
    ToastModule,
    DialogModule
  ],
  providers: [MessageService],
  templateUrl: './appointments.html',
  styleUrl: './appointments.scss',
})
export class Appointments implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly settingsService = inject(SettingsService);
  private readonly authService = inject(AuthService);
  private readonly messageService = inject(MessageService);

  readonly currentUser = this.authService.currentUser;
  readonly today = new Date();
  maxDate = signal<Date | null>(null);
  
  doctors = signal<Doctor[]>([]);
  patients = signal<Patient[]>([]);
  myAppointments = signal<Appointment[]>([]);
  availableSlots = signal<Slot[]>([]);
  isLoading = signal(false);
  isBooking = signal(false);
  showDialog = signal(false);

  bookForm = this.fb.group({
    patientId: [''],
    doctorId: ['', Validators.required],
    appointmentDate: [null as Date | null, Validators.required],
    tokenNumber: [null as number | null, Validators.required]
  });

  ngOnInit() {
    this.loadSettings();
    this.loadDoctors();
    this.loadAppointments();

    if (this.currentUser()?.role !== 'patient') {
      this.bookForm.get('patientId')?.setValidators(Validators.required);
      this.bookForm.get('patientId')?.updateValueAndValidity();
      this.loadPatients();
    }

    this.bookForm.valueChanges.subscribe(val => {
      if (val.doctorId && val.appointmentDate) {
        this.loadSlots(val.doctorId, val.appointmentDate as Date);
      } else {
        this.availableSlots.set([]);
        this.bookForm.get('tokenNumber')?.setValue(null, { emitEvent: false });
      }
    });
  }

  async loadSettings() {
    try {
      const settings = await this.settingsService.getSettings().toPromise();
      if (settings?.MAX_ADVANCE_BOOKING_DAYS) {
        const maxDays = parseInt(settings.MAX_ADVANCE_BOOKING_DAYS, 10);
        if (!isNaN(maxDays)) {
          const maxDateObj = new Date();
          maxDateObj.setDate(maxDateObj.getDate() + maxDays);
          this.maxDate.set(maxDateObj);
        }
      }
    } catch (err) {
      console.error('Failed to load settings for max date', err);
    }
  }

  async loadDoctors() {
    try {
      const docs = await this.appointmentsService.getDoctors().toPromise();
      this.doctors.set(docs || []);
    } catch (err) {
      console.error('Failed to load doctors', err);
    }
  }

  async loadPatients() {
    try {
      const pats = await this.appointmentsService.getPatients().toPromise();
      this.patients.set(pats || []);
    } catch (err) {
      console.error('Failed to load patients', err);
    }
  }

  async loadSlots(doctorId: string, dateObj: Date) {
    try {
      // Create local date string safely avoiding timezone shifts
      const offset = dateObj.getTimezoneOffset();
      const localDate = new Date(dateObj.getTime() - (offset*60*1000));
      const dateStr = localDate.toISOString().split('T')[0];

      const slots = await this.appointmentsService.getAvailableSlots(doctorId, dateStr).toPromise();
      this.availableSlots.set(slots || []);
      
      // If currently selected token is no longer available, clear it
      const currentToken = this.bookForm.get('tokenNumber')?.value;
      if (currentToken) {
        const tokenIsStillAvailable = slots?.find(s => s.tokenNumber === currentToken)?.available;
        if (!tokenIsStillAvailable) {
          this.bookForm.get('tokenNumber')?.setValue(null, { emitEvent: false });
        }
      }
    } catch (err) {
      console.error('Failed to load slots', err);
    }
  }

  async loadAppointments() {
    this.isLoading.set(true);
    try {
      const patientId = this.currentUser()?.role === 'patient' ? this.currentUser()?.id : undefined;
      const appts = await this.appointmentsService.getAppointments(patientId).toPromise();
      this.myAppointments.set(appts || []);
    } catch (err) {
      console.error('Failed to load appointments', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async onBook() {
    if (this.bookForm.invalid) return;

    this.isBooking.set(true);
    const val = this.bookForm.value;
    
    // Convert date to YYYY-MM-DD safely
    const dateObj = val.appointmentDate as Date;
    const offset = dateObj.getTimezoneOffset();
    const localDate = new Date(dateObj.getTime() - (offset*60*1000));
    const dateStr = localDate.toISOString().split('T')[0];

    // Determine actual patient ID
    const actualPatientId = this.currentUser()?.role === 'patient' 
      ? this.currentUser()!.id 
      : val.patientId!;

    const payload: Appointment = {
      patientId: actualPatientId,
      doctorId: val.doctorId!,
      appointmentDate: dateStr,
      tokenNumber: val.tokenNumber!
    };

    try {
      await this.appointmentsService.bookAppointment(payload).toPromise();
      this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Appointment booked successfully!' });
      this.bookForm.reset();
      this.showDialog.set(false);
      this.loadAppointments(); // Refresh list
    } catch (err: any) {
      const errorMsg = err.error?.message || 'Failed to book appointment';
      this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMsg });
    } finally {
      this.isBooking.set(false);
    }
  }

  openNewAppointment() {
    this.bookForm.reset();
    this.availableSlots.set([]);
    this.showDialog.set(true);
  }
}
