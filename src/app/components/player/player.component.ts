import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { Player } from '../../models/player';
import { DatabaseService } from '../../services/database.service';
import { PlayerAttributeEditorComponent } from '../player-attribute-editor/player-attribute-editor.component';

import { MatTabsModule } from '@angular/material/tabs';
import { FlexLayoutModule } from 'ngx-flexible-layout';
import { Team } from 'src/app/models/team';
import { MatListModule } from '@angular/material/list';

@Component({
    selector: 'app-player',
    templateUrl: './player.component.html',
    styleUrls: ['./player.component.scss'],
    standalone: true,
    imports: [CommonModule, PlayerAttributeEditorComponent, MatListModule, MatTabsModule, NgOptimizedImage, FlexLayoutModule]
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
