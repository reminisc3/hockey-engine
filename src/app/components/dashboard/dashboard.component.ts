import { Component, ChangeDetectorRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { DatabaseService } from '../../services/database.service';
import { LiveGameScore, NhlApiService } from '../../services/nhl-api.service';
import { Franchise, SimulatedGame } from '../../models/models';
import { PlayerSpotlightComponent } from '../player-spotlight/player-spotlight.component';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIcon,
    MatProgressSpinner,
    PlayerSpotlightComponent
  ]
})
export class DashboardComponent implements OnInit {
  liveScores: LiveGameScore[] = [];
  loadingScores = false;
  scoresOffline = false;

  franchises: Franchise[] = [];
  activeFranchise?: Franchise;
  recentGames: SimulatedGame[] = [];
  summary = { teams: 0, players: 0, franchises: 0, games: 0 };

  private cdr = inject(ChangeDetectorRef);

  constructor(
    private db: DatabaseService,
    private nhlApi: NhlApiService
  ) {}

  async ngOnInit(): Promise<void> {
    await this.loadDashboardData();
    this.loadLiveScores();
  }

  async loadDashboardData(): Promise<void> {
    const [franchises, games, summary] = await Promise.all([
      this.db.getFranchises(),
      this.db.getGames(),
      this.db.getStatsSummary()
    ]);

    this.franchises = franchises;
    this.activeFranchise = franchises[0];
    this.recentGames = games.slice(0, 5);
    this.summary = summary;
    this.cdr.detectChanges();
  }

  async loadLiveScores(): Promise<void> {
    this.loadingScores = true;
    this.scoresOffline = false;
    try {
      const scores = await firstValueFrom(this.nhlApi.getLiveScores());
      this.liveScores = scores.slice(0, 8);
      if (scores.length === 0) {
        this.scoresOffline = true;
      }
    } catch {
      this.scoresOffline = true;
    } finally {
      this.loadingScores = false;
      this.cdr.detectChanges();
    }
  }

  formatGameState(score: LiveGameScore): string {
    if (score.gameState === 'LIVE' || score.gameState === 'CRIT') {
      return `P${score.period || 1} ${score.clock || ''}`.trim();
    }
    if (score.gameState === 'FINAL' || score.gameState === 'OFF') {
      return 'FINAL';
    }
    if (score.startTimeUTC) {
      return new Date(score.startTimeUTC).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    return 'SCHED';
  }
}
