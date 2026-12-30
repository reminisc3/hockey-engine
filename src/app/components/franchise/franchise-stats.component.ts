import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { Franchise, FranchisePlayerStatLine, FranchiseTeamStatLine } from '../../models/models';

@Component({
  selector: 'app-franchise-stats',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatCardModule, MatButtonToggleModule],
  template: `
    <div class="stats-wrapper">
      <div class="toolbar">
        <mat-button-toggle-group [(ngModel)]="view" aria-label="Stats category">
          <mat-button-toggle value="skaters">Skaters</mat-button-toggle>
          <mat-button-toggle value="goalies">Goalies</mat-button-toggle>
          <mat-button-toggle value="teams">Team Stats</mat-button-toggle>
        </mat-button-toggle-group>

        @if (view !== 'teams') {
          <div class="filters">
            <mat-button-toggle-group [(ngModel)]="period" aria-label="Season or career">
              <mat-button-toggle value="season">Current Season</mat-button-toggle>
              <mat-button-toggle value="career">Franchise Career</mat-button-toggle>
            </mat-button-toggle-group>

            <mat-button-toggle-group [(ngModel)]="teamScope" aria-label="Team filter">
              <mat-button-toggle value="my">{{ franchise.teamTriCode }}</mat-button-toggle>
              <mat-button-toggle value="all">All Played</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
        }
      </div>

      <mat-card class="stats-card">
        @if (view === 'skaters') {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="left">Player</th>
                  <th>Team</th>
                  <th>Pos</th>
                  <th (click)="sortBy('gamesPlayed')" class="sortable">GP</th>
                  <th (click)="sortBy('goals')" class="sortable">G</th>
                  <th (click)="sortBy('assists')" class="sortable">A</th>
                  <th (click)="sortBy('points')" class="sortable">PTS</th>
                  <th (click)="sortBy('plusMinus')" class="sortable">+/-</th>
                  <th (click)="sortBy('shots')" class="sortable">SOG</th>
                  <th (click)="sortBy('hits')" class="sortable">HIT</th>
                  <th (click)="sortBy('blocks')" class="sortable">BLK</th>
                  <th (click)="sortBy('pim')" class="sortable">PIM</th>
                  <th>FO%</th>
                </tr>
              </thead>
              <tbody>
                @for (s of skaterStats; track s.playerId) {
                  <tr>
                    <td class="left">
                      <a class="player-link" [routerLink]="['/player', s.playerId]">{{ s.fullName }}</a>
                    </td>
                    <td>{{ s.teamTriCode }}</td>
                    <td>{{ s.positionCode }}</td>
                    <td>{{ s.gamesPlayed }}</td>
                    <td>{{ s.goals }}</td>
                    <td>{{ s.assists }}</td>
                    <td class="pts">{{ s.points }}</td>
                    <td>{{ s.plusMinus > 0 ? '+' + s.plusMinus : s.plusMinus }}</td>
                    <td>{{ s.shots }}</td>
                    <td>{{ s.hits }}</td>
                    <td>{{ s.blocks }}</td>
                    <td>{{ s.pim }}</td>
                    <td>{{ s.faceoffsTaken > 0 ? ((s.faceoffsWon / s.faceoffsTaken) * 100).toFixed(1) + '%' : '—' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="13" class="muted">No regular season skater stats yet for this franchise. Simulate games to track stats!</td></tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (view === 'goalies') {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="left">Goalie</th>
                  <th>Team</th>
                  <th>GP</th>
                  <th>W</th>
                  <th>L</th>
                  <th>OTL</th>
                  <th>SA</th>
                  <th>GA</th>
                  <th>SV</th>
                  <th>SV%</th>
                  <th>GAA</th>
                  <th>SO</th>
                </tr>
              </thead>
              <tbody>
                @for (g of goalieStats; track g.playerId) {
                  <tr>
                    <td class="left">
                      <a class="player-link" [routerLink]="['/player', g.playerId]">{{ g.fullName }}</a>
                    </td>
                    <td>{{ g.teamTriCode }}</td>
                    <td>{{ g.gamesPlayed }}</td>
                    <td class="pts">{{ g.wins }}</td>
                    <td>{{ g.losses }}</td>
                    <td>{{ g.otLosses }}</td>
                    <td>{{ g.shotsAgainst }}</td>
                    <td>{{ g.goalsAgainst }}</td>
                    <td>{{ g.saves }}</td>
                    <td>{{ g.shotsAgainst > 0 ? (g.saves / g.shotsAgainst).toFixed(3) : '.000' }}</td>
                    <td>{{ g.gamesPlayed > 0 ? (g.goalsAgainst / g.gamesPlayed).toFixed(2) : '0.00' }}</td>
                    <td>{{ g.shutouts }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="12" class="muted">No goalie stats recorded yet in this franchise.</td></tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="left">Team</th>
                  <th>GP</th>
                  <th>W</th>
                  <th>L</th>
                  <th>OTL</th>
                  <th>PTS</th>
                  <th>GF</th>
                  <th>GA</th>
                  <th>SF</th>
                  <th>SA</th>
                  <th>PP%</th>
                  <th>HIT</th>
                  <th>BLK</th>
                  <th>PIM</th>
                </tr>
              </thead>
              <tbody>
                @for (t of teamStatsList; track t.triCode) {
                  <tr [class.my-team]="t.triCode === franchise.teamTriCode">
                    <td class="left"><strong>{{ t.triCode }}</strong> <span class="team-full">{{ t.fullName }}</span></td>
                    <td>{{ t.gamesPlayed }}</td>
                    <td>{{ t.wins }}</td>
                    <td>{{ t.losses }}</td>
                    <td>{{ t.otLosses }}</td>
                    <td class="pts">{{ t.points }}</td>
                    <td>{{ t.goalsFor }}</td>
                    <td>{{ t.goalsAgainst }}</td>
                    <td>{{ t.shotsFor }}</td>
                    <td>{{ t.shotsAgainst }}</td>
                    <td>{{ t.powerPlays > 0 ? ((t.powerPlayGoals / t.powerPlays) * 100).toFixed(1) + '%' : '—' }}</td>
                    <td>{{ t.hits }}</td>
                    <td>{{ t.blocks }}</td>
                    <td>{{ t.penaltyMinutes }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </mat-card>
    </div>
  `,
  styles: [`
    .stats-wrapper { display: flex; flex-direction: column; gap: 1rem; }
    .toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.75rem; }
    .filters { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .stats-card { padding: 1rem; }
    .table-wrap { overflow-x: auto; }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.84rem;
      th, td { padding: 0.45rem 0.5rem; text-align: center; border-bottom: 1px solid var(--mat-sys-outline-variant); white-space: nowrap; }
      th.left, td.left { text-align: left; }
      th { font-size: 0.74rem; color: var(--mat-sys-on-surface-variant); }
      th.sortable { cursor: pointer; &:hover { color: var(--mat-sys-primary); } }
      .pts { font-weight: 800; color: var(--mat-sys-primary); }
      .team-full { margin-left: 0.35rem; color: var(--mat-sys-on-surface-variant); font-size: 0.78rem; }
      tr.my-team { background: color-mix(in srgb, var(--mat-sys-primary) 12%, transparent); }
    }
    .player-link { color: inherit; text-decoration: none; font-weight: 600; &:hover { text-decoration: underline; } }
    .muted { color: var(--mat-sys-on-surface-variant); padding: 1rem; }
  `]
})
export class FranchiseStatsComponent {
  @Input({ required: true }) franchise!: Franchise;

  view: 'skaters' | 'goalies' | 'teams' = 'skaters';
  period: 'season' | 'career' = 'season';
  teamScope: 'my' | 'all' = 'my';
  skaterSortKey: keyof FranchisePlayerStatLine = 'points';

  sortBy(key: keyof FranchisePlayerStatLine): void {
    this.skaterSortKey = key;
  }

  private get basePlayerStats(): FranchisePlayerStatLine[] {
    const map = this.period === 'season' ? this.franchise.playerStats : this.franchise.careerStats;
    const rows = Object.values(map || {});
    return this.teamScope === 'my'
      ? rows.filter(r => r.teamTriCode === this.franchise.teamTriCode)
      : rows;
  }

  get skaterStats(): FranchisePlayerStatLine[] {
    const key = this.skaterSortKey;
    return this.basePlayerStats
      .filter(r => !r.isGoalie)
      .sort((a, b) => Number(b[key] ?? 0) - Number(a[key] ?? 0) || b.goals - a.goals);
  }

  get goalieStats(): FranchisePlayerStatLine[] {
    return this.basePlayerStats
      .filter(r => r.isGoalie)
      .sort((a, b) => b.wins - a.wins || (b.saves / Math.max(1, b.shotsAgainst)) - (a.saves / Math.max(1, a.shotsAgainst)));
  }

  get teamStatsList(): FranchiseTeamStatLine[] {
    return Object.values(this.franchise.teamStats || {})
      .sort((a, b) => b.points - a.points || b.wins - a.wins || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst));
  }
}
