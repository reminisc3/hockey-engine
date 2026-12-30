<<<<<<< HEAD
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
=======
import { Component, OnInit } from '@angular/core';
<<<<<<< HEAD
import { ActivatedRoute, RouterLink } from '@angular/router';
>>>>>>> 494e28c7 (Updates)
=======
import { ActivatedRoute, Router } from '@angular/router';
>>>>>>> a4d488e7 (Refactor code structure for improved readability and maintainability)
import { Player } from '../../models/player';
import { DatabaseService } from '../../services/database.service';
import { DataTableComponent, TableColumn } from '../data-table/data-table.component';

@Component({
    selector: 'app-team',
    templateUrl: './team.component.html',
    styleUrls: ['./team.component.scss'],
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    imports: [MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, RouterLink, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow]
>>>>>>> 494e28c7 (Updates)
=======
    imports: [DataTableComponent]
>>>>>>> a4d488e7 (Refactor code structure for improved readability and maintainability)
})
export class TeamComponent implements OnInit {

	teamId: number;
	players: Player[] = [];
	displayedColumns: TableColumn[] = [
		{name: 'fullName', label: 'Name'},
		{name: 'positionCode', label: 'Position'},
		{name: 'sweaterNumber', label: 'Number'},
		{name: 'shootsCatches', label: 'Shoots'},
		{name: 'attributes.overall', label: 'Overall'}
	];
	
	constructor(
		private router: Router,
		private route: ActivatedRoute,
		private dbService: DatabaseService
	) { }

	ngOnInit(): void {

		this.route.params.subscribe( data => {
			this.teamId = Number(data.id);
			this.loadPlayers();
		});

	}

	loadPlayers(): void {

		this.dbService.getRoster(this.teamId).then(players => {
			this.players = players;
			console.debug(players);
		});

	}

	onLoadRow(data: any) {
		this.router.navigate(['/player', data.row.id]);
	}

}
