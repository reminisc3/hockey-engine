import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { DatabaseService } from 'src/app/services/database.service';
import { MatAccordion, MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle, MatExpansionPanelDescription } from '@angular/material/expansion';
import { MatActionList, MatListItem, MatListItemIcon, MatListItemTitle } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';

@Component({
    selector: 'app-settings',
    templateUrl: './settings.component.html',
    styleUrls: ['./settings.component.scss'],
<<<<<<< HEAD
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    imports: [MatAccordion, MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle, MatExpansionPanelDescription, MatActionList, MatListItem, MatIcon, MatListItemIcon, MatListItemTitle]
>>>>>>> 494e28c7 (Updates)
})
export class SettingsComponent implements OnInit {

  constructor(private db: DatabaseService) { }

  ngOnInit(): void {
    
  }

  onSyncAll() {
    this.db.seedAll();
  }

  onSyncTeams() {
    
  }

  onSyncPlayers() {
    
  }

}
