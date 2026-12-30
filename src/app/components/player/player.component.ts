import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Player } from '../../models/player';
import { DatabaseService } from '../../services/database.service';
import { PlayerAttributeEditorComponent } from '../player-attribute-editor/player-attribute-editor.component';
import { CommonModule } from '@angular/common';
import { MatTabsModule } from '@angular/material/tabs';
import { NgOptimizedImage } from '@angular/common'
import { FlexLayoutModule } from 'ngx-flexible-layout';
import { Team } from 'src/app/models/team';
import { MatListModule } from '@angular/material/list';

@Component({
    selector: 'app-player',
    templateUrl: './player.component.html',
<<<<<<< HEAD
<<<<<<< HEAD
    styleUrls: ['./player.component.scss'],
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    styleUrls: ['./player.component.scss']
>>>>>>> 494e28c7 (Updates)
=======
    styleUrls: ['./player.component.scss'],
    imports: [CommonModule, PlayerAttributeEditorComponent, MatListModule, MatTabsModule, NgOptimizedImage, FlexLayoutModule]
>>>>>>> a4d488e7 (Refactor code structure for improved readability and maintainability)
})
export class PlayerComponent implements OnInit {

  playerId: string|number;
  player: Player;
  team: Team;

  constructor(private route: ActivatedRoute, private dbService: DatabaseService) {

  }

  ngOnInit(): void {

  		this.route.params.subscribe( data => {

        //GET PLAYER ID FROM URL
  			this.playerId = Number(data.id);

        //RETRIEVE PLAYER MODEL FROM DATABASE FROM GIVEN ID
        this.dbService.getPlayer(this.playerId).then(player => {  
          this.player = player;

          //RETRIEVE TEAM MODEL FROM DATABASE FROM PLAYER'S TEAM ID
          this.dbService.getTeam(this.player.teamId).then(team => {
            this.team = team;
          });

          console.debug(this.player);
          if(!this.player) {
            throw new Error('Player not found');
          }
        });

  		});

  }

  getHeightDisplay() {
    const feet = Math.floor(this.player.heightInInches / 12);
    const inches = this.player.heightInInches % 12;
    return `${feet}'${inches}"`;
  }

}
