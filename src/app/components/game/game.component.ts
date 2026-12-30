import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressBar } from '@angular/material/progress-bar';
import { Franchise, SimulatedGame, SimPlayerBoxScore, Team } from '../../models/models';
import { DatabaseService } from '../../services/database.service';
import { GameService, TeamRatingSummary } from '../../services/game.service';

@Component({
  selector: 'app-game',
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    MatButtonModule,
    MatCardModule,
    MatIcon,
    MatTabsModule,
    MatProgressBar
  ]
})
export class GameComponent implements OnInit {
  teams: Team[] = [];
  franchises: Franchise[] = [];
  selectedHomeId?: number;
  selectedAwayId?: number;
  selectedFranchiseId?: number;

  homeTeam?: Team;
  awayTeam?: Team;
  homeRatings?: TeamRatingSummary;
  awayRatings?: TeamRatingSummary;

  result?: SimulatedGame;
  simulating = false;
  recentGames: SimulatedGame[] = [];

  private cdr = inject(ChangeDetectorRef);

  constructor(
    private dbService: DatabaseService,
    private gameService: GameService
  ) {}

  async ngOnInit(): Promise<void> {
    const [teams, franchises, recentGames] = await Promise.all([
      this.dbService.getTeams(),
      this.dbService.getFranchises(),
      this.dbService.getGames()
    ]);

    this.teams = teams;
    this.franchises = franchises;
    this.recentGames = recentGames.slice(0, 5);

    const phi = teams.find(t => t.triCode === 'PHI') || teams[0];
    const edm = teams.find(t => t.triCode === 'EDM') || teams[1];
    if (phi) {
      this.selectedHomeId = phi.id;
      await this.onTeamChange('home');
    }
    if (edm) {
      this.selectedAwayId = edm.id;
      await this.onTeamChange('away');
    }
    this.cdr.detectChanges();
  }

  async onTeamChange(side: 'home' | 'away'): Promise<void> {
    const id = side === 'home' ? this.selectedHomeId : this.selectedAwayId;
    if (!id) return;
    const team = this.teams.find(t => t.id === id);
    if (!team) return;

    const roster = await this.dbService.getRoster(team.triCode);
    const ratings = this.gameService.computeTeamRatings(roster);
    if (side === 'home') {
      this.homeTeam = team;
      this.homeRatings = ratings;
    } else {
      this.awayTeam = team;
      this.awayRatings = ratings;
    }
    this.cdr.detectChanges();
  }

  canSimulate(): boolean {
    return !!this.homeTeam && !!this.awayTeam && this.homeTeam.id !== this.awayTeam.id && !this.simulating;
  }

  swapTeams(): void {
    const temp = this.selectedHomeId;
    this.selectedHomeId = this.selectedAwayId;
    this.selectedAwayId = temp;
    this.onTeamChange('home');
    this.onTeamChange('away');
  }

  async simulate(): Promise<void> {
    if (!this.homeTeam || !this.awayTeam) return;
    this.simulating = true;
    try {
      this.result = await this.gameService.simulateMatchup(
        this.homeTeam,
        this.awayTeam,
        this.selectedFranchiseId
      );
      this.recentGames = (await this.dbService.getGames()).slice(0, 5);
    } finally {
      this.simulating = false;
      this.cdr.detectChanges();
    }
  }

  viewRecent(game: SimulatedGame): void {
    this.result = game;
  }

  getStatBarPct(homeVal: number, awayVal: number): number {
    const total = homeVal + awayVal;
    if (total === 0) return 50;
    return Math.round((homeVal / total) * 100);
  }

  getSkaters(list: SimPlayerBoxScore[]): SimPlayerBoxScore[] {
    return list
      .filter(p => p.positionCode !== 'G')
      .sort((a, b) => b.points - a.points || b.goals - a.goals || b.shots - a.shots);
  }

  getGoalies(list: SimPlayerBoxScore[]): SimPlayerBoxScore[] {
    return list.filter(p => p.positionCode === 'G' && (p.shotsAgainst ?? 0) > 0);
  }

  getFaceoffPct(won: number, total: number): string {
    if (!total) return '0.0%';
    return `${((won / total) * 100).toFixed(1)}%`;
  }
}
