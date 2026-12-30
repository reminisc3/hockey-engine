import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { DatabaseService } from '../../services/database.service';
import { LiveGameScore, NhlApiService } from '../../services/nhl-api.service';
import { Franchise, SimulatedGame, Team } from '../../models/models';
import { PlayerSpotlightComponent } from '../player-spotlight/player-spotlight.component';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIcon,
    MatFormField,
    MatLabel,
    MatInput,
    MatSelect,
    MatOption,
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
  teams: Team[] = [];
  summary = { teams: 0, players: 0, franchises: 0, games: 0 };

  // Start new franchise form
  newFranchiseName = '';
  newFranchiseTeamId?: number;
  newFranchiseDifficulty: Franchise['difficulty'] = 'pro';

  private cdr = inject(ChangeDetectorRef);

  constructor(
    private db: DatabaseService,
    private nhlApi: NhlApiService,
    private router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    await this.loadDashboardData();
    this.loadLiveScores();
  }

  async loadDashboardData(): Promise<void> {
    const [teams, franchises, games, summary] = await Promise.all([
      this.db.getTeams(),
      this.db.getFranchises(),
      this.db.getGames(),
      this.db.getStatsSummary()
    ]);

    this.teams = teams;
    this.franchises = franchises;
    this.activeFranchise = franchises[0];
    this.recentGames = games.slice(0, 5);
    this.summary = summary;

    if (!this.newFranchiseTeamId && teams.length) {
      const phi = teams.find(t => t.triCode === 'PHI') || teams[0];
      this.newFranchiseTeamId = phi.id;
    }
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

  async startNewFranchise(): Promise<void> {
    const team = this.teams.find(t => t.id === this.newFranchiseTeamId);
    if (!team) return;

    const name = this.newFranchiseName.trim() || `${team.teamName} Dynasty`;
    const id = await this.db.createFranchise({
      name,
      teamId: team.id,
      teamTriCode: team.triCode,
      teamName: team.fullName,
      season: this.nhlApi.getCurrentSeason(),
      difficulty: this.newFranchiseDifficulty,
      salaryCapEnabled: true
    });

    this.newFranchiseName = '';
    this.router.navigate(['/franchise', id]);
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
