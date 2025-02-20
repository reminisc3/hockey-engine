import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { DatabaseService } from '../../services/database.service';
import { NhlApiService } from '../../services/nhl-api.service';
import { Player } from '../../models/player';

@Component({
    selector: 'app-player-list',
    templateUrl: './player-list.component.html',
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
})
export class PlayerListComponent implements OnInit {

  constructor(private dbService: DatabaseService, private nhlService: NhlApiService) { }

  ngOnInit(): void {
    
  }

}
