import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SettingsService } from './settings.service';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    InputNumberModule,
    ToastModule
  ],
  providers: [MessageService],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly settingsService = inject(SettingsService);
  private readonly messageService = inject(MessageService);

  settingsForm: FormGroup = this.fb.group({
    MAX_ADVANCE_BOOKING_DAYS: [30, [Validators.required, Validators.min(1), Validators.max(365)]]
  });

  isLoading = signal(false);
  isSaving = signal(false);

  ngOnInit() {
    this.loadSettings();
  }

  async loadSettings() {
    this.isLoading.set(true);
    try {
      const settings = await this.settingsService.getSettings().toPromise();
      if (settings && settings.MAX_ADVANCE_BOOKING_DAYS) {
        this.settingsForm.patchValue({
          MAX_ADVANCE_BOOKING_DAYS: parseInt(settings.MAX_ADVANCE_BOOKING_DAYS, 10)
        });
      }
    } catch (err) {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load settings' });
    } finally {
      this.isLoading.set(false);
    }
  }

  async saveSettings() {
    if (this.settingsForm.invalid) return;
    this.isSaving.set(true);
    try {
      await this.settingsService.updateSettings(this.settingsForm.value).toPromise();
      this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Settings saved successfully' });
    } catch (err) {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to save settings' });
    } finally {
      this.isSaving.set(false);
    }
  }
}
