import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { DatabaseService } from '../../services/database.service';
import { Franchise } from '../../models/franchise';

@Component({
  selector: 'app-franchise-list',
  templateUrl: './franchise-list.component.html',
  styleUrls: ['./franchise-list.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIcon]
})
export class FranchiseListComponent implements OnInit {
  franchises: Franchise[] = [];

  private cdr = inject(ChangeDetectorRef);

  constructor(private db: DatabaseService) {}

  async ngOnInit(): Promise<void> {
    this.franchises = await this.db.getFranchises();
    this.cdr.detectChanges();
  }

  async deleteFranchise(id?: number): Promise<void> {
    if (!id) return;
    await this.db.deleteFranchise(id);
    this.franchises = await this.db.getFranchises();
    this.cdr.detectChanges();
  }
}
