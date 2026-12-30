import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-player-spotlight',
  imports: [
    MatCardModule,
    MatButtonModule
  ],
  templateUrl: './player-spotlight.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './player-spotlight.component.scss'
})
export class PlayerSpotlightComponent {

}
