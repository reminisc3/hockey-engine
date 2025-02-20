<<<<<<< HEAD
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
=======
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
>>>>>>> 494e28c7 (Updates)
import { Player } from '../../models/player';
import { DatabaseService } from '../../services/database.service';
import { MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow } from '@angular/material/table';

@Component({
    selector: 'app-team',
    templateUrl: './team.component.html',
    styleUrls: ['./team.component.scss'],
<<<<<<< HEAD
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    imports: [MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, RouterLink, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow]
>>>>>>> 494e28c7 (Updates)
})
export class TeamComponent implements OnInit {

	teamId: number;
	players: Player[] = [];
	displayedColumns: string[] = ['playerName', 'playerPos', 'playerJersey', 'playerAge', 'playerShoots'];

	constructor(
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
		});

	}

}
