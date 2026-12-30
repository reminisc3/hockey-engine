import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatabaseService } from '../../services/database.service';
import { Team } from '../../models/team';
import { DataTableComponent, TableColumn } from '../data-table/data-table.component';

@Component({
  selector: 'app-team-list',
  templateUrl: './team-list.component.html',
  styleUrls: ['./team-list.component.scss'],
  standalone: true,
  imports: [DataTableComponent]
})
export class TeamListComponent implements OnInit {
  teams: Team[] = [];
  displayedColumns: TableColumn[] = [
    { name: 'fullName', label: 'Team' },
    { name: 'triCode', label: 'Code' },
    { name: 'conference.name', label: 'Conference', filterable: true },
    { name: 'division.name', label: 'Division', filterable: true },
    { name: 'venue.name', label: 'Arena' },
    { name: 'venue.city', label: 'City' }
  ];

  private cdr = inject(ChangeDetectorRef);

  constructor(private dbService: DatabaseService, private router: Router) {}

  async ngOnInit(): Promise<void> {
    this.teams = await this.dbService.getTeams();
    this.cdr.detectChanges();
  }

  onLoadRow(data: { row: Team }): void {
    this.router.navigate(['/team', data.row.id]);
  }
}
