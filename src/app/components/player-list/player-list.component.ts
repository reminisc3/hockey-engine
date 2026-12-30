import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { DatabaseService } from '../../services/database.service';
import { NhlApiService } from '../../services/nhl-api.service';
import { Player } from '../../models/player';
import { DataTableComponent, TableColumn } from '../data-table/data-table.component';
import { Router } from '@angular/router';

@Component({
    selector: 'app-player-list',
    templateUrl: './player-list.component.html',
<<<<<<< HEAD
<<<<<<< HEAD
    styleUrls: ['./player-list.component.scss'],
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    styleUrls: ['./player-list.component.scss']
>>>>>>> 494e28c7 (Updates)
=======
    styleUrls: ['./player-list.component.scss'],
    standalone: true,
    imports: [DataTableComponent]
>>>>>>> a4d488e7 (Refactor code structure for improved readability and maintainability)
})
export class PlayerListComponent implements OnInit {

  players: Player[] = [];
  displayedColumns: TableColumn[] = [
    {name: 'fullName', label: 'Name'},
    {name: 'teamId', label: 'Team'},
    {name: 'positionCode', label: 'Position'},
    {name: 'sweaterNumber', label: 'Number'},
    {name: 'height', label: 'Height'},
    {name: 'weightInPounds', label: 'Weight'},
    {name: 'attributes.overall', label: 'Overall'},
  ];

  constructor(private dbService: DatabaseService, private nhlService: NhlApiService, private router: Router) {
    this.dbService.getPlayers().then(players => this.players = players);
  }

  ngOnInit(): void {
    
  }

  onLoadRow(data: any) {
		this.router.navigate(['/player', data.row.id]);
	}

}
