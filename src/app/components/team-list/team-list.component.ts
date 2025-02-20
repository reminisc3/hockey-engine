import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { DatabaseService } from '../../services/database.service';
import { Team } from '../../models/team';
import { MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow } from '@angular/material/table';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'app-team-list',
    templateUrl: './team-list.component.html',
    styleUrls: ['./team-list.component.scss'],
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
export class TeamListComponent implements OnInit {

	teams: Team[] = [];
	displayedColumns: string[] = ['fullName', 'conference', 'division'];

	constructor(private dbService: DatabaseService) { }

	ngOnInit(): void {

		this.getTeams().then(teams => {
			this.teams = teams;
			console.warn(teams);
		});

	}

	getTeams(): Promise<Team[]> {
		return this.dbService.getTeams();
	}

}
