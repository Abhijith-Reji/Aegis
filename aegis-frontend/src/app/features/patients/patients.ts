import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PatientsService, Patient } from './patients.service';

import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';

@Component({
  selector: 'app-patients',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CardModule,
    TableModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    DatePickerModule,
    SelectModule,
    ToastModule,
    DatePipe,
    TooltipModule
  ],
  providers: [MessageService],
  templateUrl: './patients.html',
  styleUrl: './patients.scss',
})
export class Patients implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly patientsService = inject(PatientsService);
  private readonly messageService = inject(MessageService);

  patients = signal<Patient[]>([]);
  isLoading = signal(false);
  isSaving = signal(false);
  showDialog = signal(false);
  today = new Date();

  patientForm: FormGroup = this.fb.group({
    patientName: ['', [Validators.required, Validators.maxLength(100)]],
    mobileNumber: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9+\-\s()]*$/), Validators.maxLength(20)]],
    gender: ['', Validators.required],
    age: [null, [Validators.required, Validators.min(0), Validators.max(150)]],
    dob: [null],
    bloodGroup: [''],
    address: ['', [Validators.maxLength(500)]],
    email: ['', [Validators.email, Validators.maxLength(100)]],
    emergencyContact: ['', [Validators.maxLength(100)]],
    maritalStatus: [''],
    occupation: ['', [Validators.maxLength(100)]],
    nationality: ['', [Validators.maxLength(50)]]
  });

  genderOptions = [
    { label: 'Male', value: 'Male' },
    { label: 'Female', value: 'Female' },
    { label: 'Other', value: 'Other' }
  ];

  bloodGroupOptions = [
    { label: 'A+', value: 'A+' }, { label: 'A-', value: 'A-' },
    { label: 'B+', value: 'B+' }, { label: 'B-', value: 'B-' },
    { label: 'AB+', value: 'AB+' }, { label: 'AB-', value: 'AB-' },
    { label: 'O+', value: 'O+' }, { label: 'O-', value: 'O-' }
  ];

  maritalStatusOptions = [
    { label: 'Single', value: 'Single' },
    { label: 'Married', value: 'Married' },
    { label: 'Divorced', value: 'Divorced' },
    { label: 'Widowed', value: 'Widowed' }
  ];

  ngOnInit() {
    this.loadPatients();
  }

  async loadPatients() {
    this.isLoading.set(true);
    try {
      const data = await this.patientsService.getPatients().toPromise();
      this.patients.set(data || []);
    } catch (err) {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load patients' });
    } finally {
      this.isLoading.set(false);
    }
  }

  openNewPatient() {
    this.patientForm.reset();
    this.showDialog.set(true);
  }

  async savePatient() {
    if (this.patientForm.invalid) {
      this.patientForm.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    const formValue = this.patientForm.value;
    
    // Format dob safely
    if (formValue.dob) {
      const dateObj = formValue.dob as Date;
      const offset = dateObj.getTimezoneOffset();
      const localDate = new Date(dateObj.getTime() - (offset * 60 * 1000));
      formValue.dob = localDate.toISOString().split('T')[0];
    }

    try {
      await this.patientsService.createPatient(formValue).toPromise();
      this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Patient registered successfully' });
      this.showDialog.set(false);
      this.loadPatients();
    } catch (err) {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to register patient' });
    } finally {
      this.isSaving.set(false);
    }
  }
}
