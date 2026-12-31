import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  details?: string[];
  confirmText?: string;
  cancelText?: string;
  confirmColor?: 'primary' | 'accent' | 'warn';
  icon?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIcon],
  template: `
    <div class="confirm-dialog">
      <div class="dialog-header">
        @if (data.icon) {
          <mat-icon class="header-icon" [class.warn]="data.confirmColor === 'warn'">{{ data.icon }}</mat-icon>
        }
        <h2 mat-dialog-title>{{ data.title }}</h2>
      </div>

      <mat-dialog-content>
        <p class="message">{{ data.message }}</p>
        @if (data.details?.length) {
          <ul class="details-list">
            @for (line of data.details; track line) {
              <li>{{ line }}</li>
            }
          </ul>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button (click)="close(false)">{{ data.cancelText || 'Cancel' }}</button>
        <button
          mat-flat-button
          [color]="data.confirmColor || 'primary'"
          (click)="close(true)"
        >
          {{ data.confirmText || 'Confirm' }}
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .confirm-dialog {
      min-width: min(420px, 85vw);
    }
    .dialog-header {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 1rem 1.5rem 0;
    }
    .dialog-header h2[mat-dialog-title] {
      margin: 0;
      padding: 0;
      font-size: 1.2rem;
    }
    .header-icon {
      color: var(--mat-sys-primary);
      &.warn {
        color: var(--mat-sys-error, #dc2626);
      }
    }
    .message {
      margin: 0.25rem 0 0.5rem;
      line-height: 1.5;
      color: var(--mat-sys-on-surface);
    }
    .details-list {
      margin: 0.5rem 0 0;
      padding-left: 1.25rem;
      font-size: 0.9rem;
      color: var(--mat-sys-on-surface-variant);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
  `]
})
export class ConfirmDialogComponent {
  constructor(
    private dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData
  ) {}

  close(result: boolean): void {
    this.dialogRef.close(result);
  }
}
