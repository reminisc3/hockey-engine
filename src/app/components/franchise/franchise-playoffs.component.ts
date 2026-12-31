import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';
import { Franchise, FranchiseTeamStanding, PlayoffSeries } from '../../models/models';
import { FranchiseService } from '../../services/franchise.service';

@Component({
  selector: 'app-franchise-playoffs',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatButtonModule, MatButtonToggleModule, MatIcon],
  template: `
    <div class="playoffs-wrapper">
      @if (franchise.playoffs; as bracket) {
        <mat-card class="bracket-card">
          <div class="section-head">
            <div>
              <h2>Stanley Cup Playoffs &bull; {{ franchiseService.formatSeasonLabel(bracket.season) }}</h2>
              <p class="subtitle">
                @if (bracket.championTriCode) {
                  Stanley Cup Champion: <strong>{{ bracket.championName }} ({{ bracket.championTriCode }})</strong>
                } @else {
                  Round {{ bracket.round }} in progress
                }
              </p>
            </div>
            <div class="actions">
              @if (!bracket.championTriCode) {
                <button mat-flat-button color="primary" (click)="simRound.emit()" [disabled]="simming">
                  <mat-icon>fast_forward</mat-icon>
                  Sim Round {{ bracket.round }}
                </button>
              } @else if (franchise.phase === 'playoffs') {
                <button mat-flat-button color="primary" (click)="startOffseason.emit()" [disabled]="simming">
                  <mat-icon>celebration</mat-icon>
                  Start Offseason (Draft &amp; FA)
                </button>
              }
            </div>
          </div>

          @if (bracket.championTriCode) {
            <div class="cup-banner">
              <mat-icon>emoji_events</mat-icon>
              <div>
                <strong>{{ bracket.championName }}</strong> win the Stanley Cup!
                <span class="runner-up">Defeated {{ bracket.runnerUpName }}</span>
              </div>
            </div>
          }

          <div class="rounds-grid">
            @for (r of [1, 2, 3, 4]; track r) {
              @if (seriesForRound(r).length > 0) {
                <div class="round-col">
                  <h4 class="round-title">{{ roundLabel(r) }}</h4>
                  @for (s of seriesForRound(r); track s.id) {
                    <div class="series-card" [class.user-series]="isUserSeries(s)" [class.decided]="!!s.winnerTriCode">
                      <div class="series-label">{{ s.label }}</div>
                      <div class="seed-row" [class.winner]="s.winnerTriCode === s.higherSeedTriCode">
                        <span class="tri">{{ s.higherSeedTriCode }}</span>
                        <span class="wins">{{ s.higherSeedWins }}</span>
                      </div>
                      <div class="seed-row" [class.winner]="s.winnerTriCode === s.lowerSeedTriCode">
                        <span class="tri">{{ s.lowerSeedTriCode }}</span>
                        <span class="wins">{{ s.lowerSeedWins }}</span>
                      </div>
                      @if (!s.winnerTriCode) {
                        <div class="series-actions">
                          <button mat-button class="tiny-btn" (click)="simGame.emit(s.id)" [disabled]="simming">Game</button>
                          <button mat-button color="primary" class="tiny-btn" (click)="simSeries.emit(s.id)" [disabled]="simming">Series</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            }
          </div>
        </mat-card>
      } @else {
        <mat-card class="empty-bracket">
          <div>
            <h3>Playoffs Not Started</h3>
            <p class="subtitle">Finish the 84-game regular season to seed the top 16 teams, or advance to the playoffs after simulating the remaining games.</p>
          </div>
          <button mat-stroked-button color="primary" (click)="beginPlayoffs.emit()" [disabled]="simming">
            <mat-icon>fast_forward</mat-icon>
            Sim Season &amp; Start Playoffs
          </button>
        </mat-card>
      }

      @if ((franchise.stanleyCupHistory || []).length > 0) {
        <mat-card class="history-card">
          <h3>Stanley Cup Champions</h3>
          <div class="history-list">
            @for (c of franchise.stanleyCupHistory; track c.season) {
              <div class="history-row">
                <span class="season">{{ c.season }}</span>
                <strong><mat-icon class="cup-ic">emoji_events</mat-icon> {{ c.winnerName }} ({{ c.winnerTriCode }})</strong>
                <span class="muted">def. {{ c.runnerUpName }} ({{ c.seriesScore }})</span>
              </div>
            }
          </div>
        </mat-card>
      }

      <mat-card class="standings-card">
        <div class="section-head">
          <h3>Standings</h3>
          <mat-button-toggle-group [(ngModel)]="scope" aria-label="Standings scope">
            <mat-button-toggle value="league">League</mat-button-toggle>
            <mat-button-toggle value="Eastern">Eastern</mat-button-toggle>
            <mat-button-toggle value="Western">Western</mat-button-toggle>
          </mat-button-toggle-group>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th class="left">Team</th>
                <th>Div</th>
                <th>GP</th>
                <th>W</th>
                <th>L</th>
                <th>OTL</th>
                <th>PTS</th>
                <th>GF</th>
                <th>GA</th>
                <th>DIFF</th>
              </tr>
            </thead>
            <tbody>
              @for (row of displayedStandings; track row.triCode; let i = $index) {
                <tr [class.my-team]="row.triCode === franchise.teamTriCode" [class.cutline]="scope === 'league' ? i === 15 : i === 7">
                  <td>{{ i + 1 }}</td>
                  <td class="left">
                    <strong>{{ row.triCode }}</strong>
                    <span class="team-full">{{ row.fullName }}</span>
                  </td>
                  <td>{{ row.division }}</td>
                  <td>{{ row.gamesPlayed }}</td>
                  <td>{{ row.wins }}</td>
                  <td>{{ row.losses }}</td>
                  <td>{{ row.otLosses }}</td>
                  <td class="pts">{{ row.points }}</td>
                  <td>{{ row.goalsFor }}</td>
                  <td>{{ row.goalsAgainst }}</td>
                  <td [class.pos]="row.goalDiff > 0" [class.neg]="row.goalDiff < 0">
                    {{ row.goalDiff > 0 ? '+' + row.goalDiff : row.goalDiff }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </mat-card>
    </div>
  `,
  styles: [`
    .playoffs-wrapper { display: flex; flex-direction: column; gap: 1rem; }
    .bracket-card, .standings-card, .history-card { padding: 1rem; }
    .empty-bracket {
      padding: 1rem;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      h3 { margin: 0 0 0.25rem; }
    }
    .section-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 0.85rem;
      h2, h3 { margin: 0; }
    }
    .subtitle { margin: 0.15rem 0 0; font-size: 0.88rem; color: var(--mat-sys-on-surface-variant); }
    .cup-banner {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.85rem 1rem;
      border-radius: 8px;
      margin-bottom: 1rem;
      background: color-mix(in srgb, #f59e0b 18%, transparent);
      border: 1px solid #f59e0b;
      mat-icon { color: #d97706; font-size: 2rem; width: 2rem; height: 2rem; }
      .runner-up { display: block; font-size: 0.82rem; color: var(--mat-sys-on-surface-variant); }
    }
    .rounds-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 0.85rem;
    }
    .round-col { display: flex; flex-direction: column; gap: 0.6rem; }
    .round-title {
      margin: 0;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--mat-sys-on-surface-variant);
    }
    .series-card {
      padding: 0.6rem 0.75rem;
      border-radius: 8px;
      background: var(--mat-sys-surface-container);
      border: 1px solid var(--mat-sys-outline-variant);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .series-card.user-series {
      border-color: var(--mat-sys-primary);
      background: color-mix(in srgb, var(--mat-sys-primary) 10%, var(--mat-sys-surface-container));
    }
    .series-label {
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
    }
    .seed-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.9rem;
      padding: 0.15rem 0;
    }
    .seed-row.winner { font-weight: 800; color: var(--mat-sys-primary); }
    .wins { font-weight: 800; }
    .series-actions { display: flex; justify-content: flex-end; gap: 0.25rem; margin-top: 0.2rem; }
    .tiny-btn { min-width: 0; padding: 0 0.45rem; height: 24px; line-height: 24px; font-size: 0.72rem; }
    .history-list { display: flex; flex-direction: column; gap: 0.4rem; }
    .history-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.65rem;
      padding: 0.45rem 0.65rem;
      border-radius: 6px;
      background: var(--mat-sys-surface-container);
      .season { font-weight: 700; color: var(--mat-sys-primary); }
      .cup-ic { font-size: 16px; width: 16px; height: 16px; vertical-align: middle; color: #d97706; }
    }
    .table-wrap { overflow-x: auto; }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.85rem;
      th, td {
        padding: 0.45rem 0.5rem;
        text-align: center;
        border-bottom: 1px solid var(--mat-sys-outline-variant);
        white-space: nowrap;
      }
      th.left, td.left { text-align: left; }
      th { font-size: 0.74rem; color: var(--mat-sys-on-surface-variant); font-weight: 700; }
      .team-full { margin-left: 0.4rem; color: var(--mat-sys-on-surface-variant); font-size: 0.8rem; }
      .pts { font-weight: 800; }
      .pos { color: #16a34a; font-weight: 600; }
      .neg { color: #dc2626; font-weight: 600; }
      tr.my-team { background: color-mix(in srgb, var(--mat-sys-primary) 12%, transparent); }
      tr.cutline td { border-bottom: 2px dashed var(--mat-sys-primary); }
    }
    .muted { color: var(--mat-sys-on-surface-variant); font-size: 0.85rem; }
  `]
})
export class FranchisePlayoffsComponent {
  @Input({ required: true }) franchise!: Franchise;
  @Input() simming = false;
  @Output() beginPlayoffs = new EventEmitter<void>();
  @Output() simGame = new EventEmitter<string>();
  @Output() simSeries = new EventEmitter<string>();
  @Output() simRound = new EventEmitter<void>();
  @Output() startOffseason = new EventEmitter<void>();

  scope: 'league' | 'Eastern' | 'Western' = 'league';

  constructor(public franchiseService: FranchiseService) {}

  seriesForRound(r: number): PlayoffSeries[] {
    return (this.franchise.playoffs?.series || []).filter(s => s.round === r);
  }

  roundLabel(r: number): string {
    switch (r) {
      case 1: return 'Round 1';
      case 2: return 'Round 2';
      case 3: return 'Conf. Finals';
      case 4: return 'Stanley Cup Final';
      default: return `Round ${r}`;
    }
  }

  isUserSeries(s: PlayoffSeries): boolean {
    return s.higherSeedTriCode === this.franchise.teamTriCode || s.lowerSeedTriCode === this.franchise.teamTriCode;
  }

  get displayedStandings(): FranchiseTeamStanding[] {
    const all = this.franchise.standings || [];
    const filtered = this.scope === 'league' ? all : all.filter(s => s.conference === this.scope);
    return this.franchiseService.sortStandings(filtered);
  }
}
