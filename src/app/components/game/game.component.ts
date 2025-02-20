import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Team } from '../../models/team';
import { DatabaseService } from '../../services/database.service';
import { FlexModule } from 'ngx-flexible-layout/flex';
import { FormsModule } from '@angular/forms';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatSelect } from '@angular/material/select';
import { NgFor } from '@angular/common';
import { MatOption } from '@angular/material/core';
import { MatButton } from '@angular/material/button';

@Component({
    selector: 'app-game',
    templateUrl: './game.component.html',
    styleUrls: ['./game.component.scss'],
<<<<<<< HEAD
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    imports: [FlexModule, FormsModule, MatFormField, MatLabel, MatSelect, NgFor, MatOption, MatButton]
>>>>>>> 494e28c7 (Updates)
})
export class GameComponent implements OnInit {

  homeTeam: Team;
  awayTeam: Team;
  teams: Team[];

  constructor(private dbService: DatabaseService) {
    this.dbService.getTeams().then((teams) => {
      this.teams = teams;
    });
  }

  ngOnInit(): void {
  }

  canSimulate(): boolean {
    if(!this.homeTeam || !this.awayTeam) return false;
    return true;
  }

  async simulate() {
    alert('Simulate');
  }

}
