import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DatabaseService } from '../../services/database.service';
import { Franchise } from '../../models/franchise';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-franchise-list',
  templateUrl: './franchise-list.component.html',
  styleUrls: ['./franchise-list.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIcon, MatDialogModule]
})
export class FranchiseListComponent implements OnInit {
  franchises: Franchise[] = [];

  private cdr = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);

  constructor(private db: DatabaseService) {}

  async ngOnInit(): Promise<void> {
    this.franchises = await this.db.getFranchises();
    this.cdr.detectChanges();
  }

  async deleteFranchise(franchise: Franchise): Promise<void> {
    if (!franchise.id) return;
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Franchise?',
        message: `Are you sure you want to delete "${franchise.name}" (${franchise.teamName})?`,
        details: ['All schedule progress, standings, contracts, trades, and draft history for this save will be permanently removed.'],
        confirmText: 'Delete Franchise',
        cancelText: 'Keep',
        confirmColor: 'warn',
        icon: 'delete_forever'
      }
    });
    const confirmed = await firstValueFrom(ref.afterClosed());
    if (!confirmed) return;

    await this.db.deleteFranchise(franchise.id);
    this.franchises = await this.db.getFranchises();
    this.cdr.detectChanges();
  }
}
