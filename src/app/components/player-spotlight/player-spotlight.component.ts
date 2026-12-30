import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { DatabaseService } from '../../services/database.service';
import { Player } from '../../models/player';

@Component({
  selector: 'app-player-spotlight',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIcon],
  templateUrl: './player-spotlight.component.html',
  styleUrl: './player-spotlight.component.scss'
})
export class PlayerSpotlightComponent implements OnInit {
  player?: Player;
  stars: Player[] = [];
  index = 0;

  private cdr = inject(ChangeDetectorRef);

  constructor(private db: DatabaseService) {}

  async ngOnInit(): Promise<void> {
    const all = await this.db.getPlayers();
    this.stars = all
      .filter(p => (p.attributes?.overall ?? 0) >= 87)
      .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0))
      .slice(0, 12);

    const michkov = all.find(p => p.lastName === 'Michkov');
    if (michkov) {
      this.player = michkov;
      const foundIdx = this.stars.findIndex(s => s.id === michkov.id);
      if (foundIdx >= 0) this.index = foundIdx;
    } else if (this.stars.length) {
      this.player = this.stars[0];
    }
    this.cdr.detectChanges();
  }

  nextPlayer(): void {
    if (!this.stars.length) return;
    this.index = (this.index + 1) % this.stars.length;
    this.player = this.stars[this.index];
  }

  getAttributePairs(): { label: string; value: number }[] {
    const attrs: any = this.player?.attributes;
    if (!attrs) return [];
    if (this.player?.positionCode === 'G') {
      return [
        { label: 'REF', value: attrs.reflexes ?? 0 },
        { label: 'GLV', value: attrs.glove ?? 0 },
        { label: 'BLK', value: attrs.blocker ?? 0 },
        { label: 'ANG', value: attrs.angles ?? 0 }
      ];
    }
    return [
      { label: 'OFF', value: attrs.offense ?? 0 },
      { label: 'DEF', value: attrs.defense ?? 0 },
      { label: 'SHT', value: attrs.shooting ?? 0 },
      { label: 'SPD', value: attrs.speed ?? 0 }
    ];
  }
}
