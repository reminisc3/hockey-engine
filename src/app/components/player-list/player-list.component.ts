import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatabaseService } from '../../services/database.service';
import { Player } from '../../models/player';
import { DataTableComponent, TableColumn } from '../data-table/data-table.component';

@Component({
  selector: 'app-player-list',
  templateUrl: './player-list.component.html',
  styleUrls: ['./player-list.component.scss'],
  standalone: true,
  imports: [DataTableComponent]
})
export class PlayerListComponent implements OnInit {
  players: Player[] = [];
  displayedColumns: TableColumn[] = [
    { name: 'fullName', label: 'Name' },
    { name: 'teamId', label: 'Team', filterable: true },
    { name: 'positionCode', label: 'Position', filterable: true },
    { name: 'sweaterNumber', label: '#', align: 'right' },
    { name: 'height', label: 'Height' },
    { name: 'weightInPounds', label: 'Weight', align: 'right' },
    { name: 'attributes.overall', label: 'Overall', align: 'right' }
  ];

  private cdr = inject(ChangeDetectorRef);

  constructor(private dbService: DatabaseService, private router: Router) {}

  async ngOnInit(): Promise<void> {
    this.players = await this.dbService.getPlayers();
    this.cdr.detectChanges();
  }

  onLoadRow(data: { row: Player }): void {
    this.router.navigate(['/player', data.row.id]);
  }
}
