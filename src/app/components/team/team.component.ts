import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Player } from '../../models/player';
import { DatabaseService } from '../../services/database.service';
import { DataTableComponent, TableColumn } from '../data-table/data-table.component';

@Component({
    selector: 'app-team',
    templateUrl: './team.component.html',
    styleUrls: ['./team.component.scss'],
    standalone: true,
    imports: [DataTableComponent]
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
