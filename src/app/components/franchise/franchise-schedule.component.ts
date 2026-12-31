import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { Franchise, ScheduledGame, ScheduleViewMode } from '../../models/models';
import { FranchiseService } from '../../services/franchise.service';

interface CalendarDay {
  dateStr: string;
  dayNum: number;
  inMonth: boolean;
  games: ScheduledGame[];
  draftLabel?: string;
}

@Component({
  selector: 'app-franchise-schedule',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatCardModule, MatIcon],
  template: `
    <div class="schedule-toolbar">
      <div class="toolbar-left">
        <mat-button-toggle-group [(ngModel)]="phaseFilter" aria-label="Schedule phase filter">
          <mat-button-toggle value="all">All ({{ allGames.length }})</mat-button-toggle>
          <mat-button-toggle value="preseason">Preseason ({{ preseasonCount }})</mat-button-toggle>
          <mat-button-toggle value="regular">Regular ({{ regularCount }})</mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      <div class="toolbar-right">
        <mat-button-toggle-group [ngModel]="viewMode" (ngModelChange)="onViewModeChange($event)" aria-label="Schedule layout">
          <mat-button-toggle value="board">
            <mat-icon>view_agenda</mat-icon>
            Board
          </mat-button-toggle>
          <mat-button-toggle value="calendar">
            <mat-icon>calendar_month</mat-icon>
            Calendar
          </mat-button-toggle>
        </mat-button-toggle-group>

        <button mat-stroked-button (click)="regenerate.emit(true)" [disabled]="simming">
          <mat-icon>shuffle</mat-icon>
          Randomize Schedule
        </button>
      </div>
    </div>

    @if (viewMode === 'board') {
      <div class="board-sections">
        @for (group of boardGroups; track group.monthKey) {
          <div class="month-section">
            <h3 class="month-title">{{ group.label }}</h3>
            <div class="board-grid">
              @for (g of group.games; track g.id) {
                <mat-card class="game-tile" [class.played]="g.played" [class.won]="g.played && g.winnerTriCode === franchise.teamTriCode" [class.lost]="g.played && g.winnerTriCode !== franchise.teamTriCode" [class.preseason]="g.phase === 'preseason'">
                  <a class="tile-link" [routerLink]="['/franchise', franchise.id, 'game', g.id]" title="View matchup preview">
                    <div class="tile-top">
                      <span class="phase-pill" [class.pre]="g.phase === 'preseason'">
                        {{ g.phase === 'preseason' ? 'PRE' : 'REG' }} #{{ g.gameNumber }}
                      </span>
                      <span class="date-text">{{ formatShortDate(g.date) }}</span>
                    </div>

                    <div class="tile-matchup">
                      <span class="loc-tag">{{ g.homeTriCode === franchise.teamTriCode ? 'vs' : '@' }}</span>
                      <strong class="opp-code">{{ g.homeTriCode === franchise.teamTriCode ? g.awayTriCode : g.homeTriCode }}</strong>
                      <span class="home-away">{{ g.homeTriCode === franchise.teamTriCode ? 'HOME' : 'AWAY' }}</span>
                    </div>
                  </a>

                  <div class="tile-bottom">
                    @if (g.played) {
                      <a class="result-badge" [class.win]="g.winnerTriCode === franchise.teamTriCode" [routerLink]="['/franchise', franchise.id, 'game', g.id]">
                        {{ getResultLabel(g) }}
                        {{ g.homeTriCode === franchise.teamTriCode ? g.homeGoals + '-' + g.awayGoals : g.awayGoals + '-' + g.homeGoals }}
                        @if (g.wentToShootout) { (SO) } @else if (g.wentToOvertime) { (OT) }
                      </a>
                    } @else {
                      <button mat-button color="primary" class="sim-mini" (click)="simGame.emit(g)" [disabled]="simming">
                        <mat-icon>play_arrow</mat-icon>
                        Sim
                      </button>
                      <a mat-button class="preview-mini" [routerLink]="['/franchise', franchise.id, 'game', g.id]">Preview</a>
                    }
                  </div>
                </mat-card>
              }
            </div>
          </div>
        } @empty {
          <p class="muted">No games scheduled for this filter.</p>
        }
      </div>
    } @else {
      <mat-card class="calendar-card">
        <div class="cal-header">
          <button mat-icon-button (click)="shiftMonth(-1)" aria-label="Previous month">
            <mat-icon>chevron_left</mat-icon>
          </button>
          <h3>{{ currentMonthLabel }}</h3>
          <button mat-icon-button (click)="shiftMonth(1)" aria-label="Next month">
            <mat-icon>chevron_right</mat-icon>
          </button>
        </div>

        <div class="cal-weekdays">
          @for (d of weekdays; track d) {
            <div class="weekday">{{ d }}</div>
          }
        </div>

        <div class="cal-grid">
          @for (day of calendarDays; track day.dateStr) {
            <div class="cal-cell" [class.out-month]="!day.inMonth" [class.has-game]="day.games.length > 0" [class.draft-day]="!!day.draftLabel">
              <span class="day-num">{{ day.dayNum }}</span>
              @if (day.draftLabel) {
                <span class="cal-draft-pill">{{ day.draftLabel }}</span>
              }
              @for (g of day.games; track g.id) {
                <a
                  class="cal-game-pill"
                  [class.pre]="g.phase === 'preseason'"
                  [class.won]="g.played && g.winnerTriCode === franchise.teamTriCode"
                  [class.lost]="g.played && g.winnerTriCode !== franchise.teamTriCode"
                  [routerLink]="['/franchise', franchise.id, 'game', g.id]"
                >
                  <span class="cg-opp">{{ g.homeTriCode === franchise.teamTriCode ? 'vs ' + g.awayTriCode : '@ ' + g.homeTriCode }}</span>
                  @if (g.played) {
                    <span class="cg-res">
                      {{ getResultLabel(g) }} {{ g.homeTriCode === franchise.teamTriCode ? g.homeGoals + '-' + g.awayGoals : g.awayGoals + '-' + g.homeGoals }}
                    </span>
                  } @else {
                    <span class="cg-res pending">Preview</span>
                  }
                </a>
              }
            </div>
          }
        </div>
      </mat-card>
    }
  `,
  styles: [`
    .schedule-toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .toolbar-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .board-sections {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .month-title {
      margin: 0 0 0.5rem;
      font-size: 0.95rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--mat-sys-on-surface-variant);
    }
    .board-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 0.6rem;
    }
    .game-tile {
      padding: 0.65rem 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      border-left: 3px solid var(--mat-sys-outline-variant);
    }
    .game-tile.preseason { border-left-color: #f59e0b; }
    .game-tile.won { border-left-color: #22c55e; }
    .game-tile.lost { border-left-color: #ef4444; }
    .tile-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.72rem;
    }
    .phase-pill {
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: var(--mat-sys-surface-container-highest);
      font-weight: 700;
    }
    .phase-pill.pre {
      background: color-mix(in srgb, #f59e0b 20%, transparent);
      color: #b45309;
    }
    .date-text { color: var(--mat-sys-on-surface-variant); }
    .tile-matchup {
      display: flex;
      align-items: baseline;
      gap: 0.3rem;
    }
    .loc-tag {
      font-size: 0.78rem;
      color: var(--mat-sys-on-surface-variant);
    }
    .opp-code { font-size: 1.05rem; font-weight: 800; }
    .home-away {
      margin-left: auto;
      font-size: 0.65rem;
      font-weight: 600;
      color: var(--mat-sys-on-surface-variant);
    }
    .tile-link {
      text-decoration: none;
      color: inherit;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      &:hover .opp-code { color: var(--mat-sys-primary); }
    }
    .tile-bottom {
      min-height: 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.2rem;
    }
    .sim-mini, .preview-mini {
      padding: 0 0.45rem;
      min-width: 0;
      height: 26px;
      line-height: 26px;
      font-size: 0.74rem;
    }
    .result-badge {
      font-size: 0.78rem;
      font-weight: 700;
      color: #dc2626;
      text-decoration: none;
    }
    .result-badge.win { color: #16a34a; }
    .cal-cell.draft-day {
      border-color: #8b5cf6;
      background: color-mix(in srgb, #8b5cf6 12%, var(--mat-sys-surface-container));
    }
    .cal-draft-pill {
      font-size: 0.65rem;
      font-weight: 800;
      padding: 0.15rem 0.3rem;
      border-radius: 4px;
      background: color-mix(in srgb, #8b5cf6 24%, transparent);
      color: #6d28d9;
    }
    .cal-game-pill {
      text-decoration: none;
    }
    .calendar-card { padding: 1rem; }
    .cal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.75rem;
      h3 { margin: 0; font-size: 1.05rem; font-weight: 700; }
    }
    .cal-weekdays, .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 0.35rem;
    }
    .weekday {
      text-align: center;
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      padding-bottom: 0.25rem;
    }
    .cal-cell {
      min-height: 76px;
      border-radius: 6px;
      padding: 0.35rem;
      background: var(--mat-sys-surface-container-low);
      border: 1px solid var(--mat-sys-outline-variant);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .cal-cell.out-month { opacity: 0.4; }
    .cal-cell.has-game { background: var(--mat-sys-surface-container); }
    .day-num {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--mat-sys-on-surface-variant);
    }
    .cal-game-pill {
      border: none;
      border-radius: 5px;
      padding: 0.25rem 0.35rem;
      text-align: left;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      font-size: 0.7rem;
      line-height: 1.25;
    }
    .cal-game-pill.pre {
      background: color-mix(in srgb, #f59e0b 24%, transparent);
      color: var(--mat-sys-on-surface);
    }
    .cal-game-pill.won {
      background: color-mix(in srgb, #22c55e 22%, transparent);
      color: var(--mat-sys-on-surface);
      cursor: default;
    }
    .cal-game-pill.lost {
      background: color-mix(in srgb, #ef4444 22%, transparent);
      color: var(--mat-sys-on-surface);
      cursor: default;
    }
    .cg-opp { font-weight: 700; }
    .cg-res { font-size: 0.68rem; }
    .cg-res.pending { opacity: 0.8; }
    .muted { color: var(--mat-sys-on-surface-variant); }
  `]
})
export class FranchiseScheduleComponent implements OnChanges {
  @Input({ required: true }) franchise!: Franchise;
  @Input() simming = false;
  @Output() simGame = new EventEmitter<ScheduledGame>();
  @Output() regenerate = new EventEmitter<boolean>();
  @Output() viewModeChange = new EventEmitter<ScheduleViewMode>();

  phaseFilter: 'all' | 'preseason' | 'regular' = 'all';
  viewMode: ScheduleViewMode = 'board';
  weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  calYear = new Date().getFullYear();
  calMonth = 9; // October
  private initializedMonth = false;

  constructor(private franchiseService: FranchiseService) {}

  ngOnChanges(): void {
    if (this.franchise?.scheduleViewMode) {
      this.viewMode = this.franchise.scheduleViewMode;
    }
    if (!this.initializedMonth && this.franchise?.schedule?.length) {
      const next = this.franchise.schedule.find(g => !g.played) || this.franchise.schedule[0];
      const [y, m] = next.date.split('-').map(Number);
      if (y && m) {
        this.calYear = y;
        this.calMonth = m - 1;
        this.initializedMonth = true;
      }
    }
  }

  onViewModeChange(mode: ScheduleViewMode): void {
    this.viewMode = mode;
    this.viewModeChange.emit(mode);
  }

  get allGames(): ScheduledGame[] {
    return this.franchise?.schedule || [];
  }

  get preseasonCount(): number {
    return this.allGames.filter(g => g.phase === 'preseason').length;
  }

  get regularCount(): number {
    return this.allGames.filter(g => g.phase === 'regular').length;
  }

  get filteredGames(): ScheduledGame[] {
    if (this.phaseFilter === 'all') return this.allGames;
    return this.allGames.filter(g => g.phase === this.phaseFilter);
  }

  get boardGroups(): { monthKey: string; label: string; games: ScheduledGame[] }[] {
    const groups = new Map<string, ScheduledGame[]>();
    for (const g of this.filteredGames) {
      const key = g.date.slice(0, 7);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(g);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, games]) => {
        const [y, m] = monthKey.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, 1));
        const label = dt.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
        return { monthKey, label, games };
      });
  }

  get currentMonthLabel(): string {
    const dt = new Date(Date.UTC(this.calYear, this.calMonth, 1));
    return dt.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  get calendarDays(): CalendarDay[] {
    const first = new Date(Date.UTC(this.calYear, this.calMonth, 1));
    const startDow = first.getUTCDay();
    const start = new Date(first);
    start.setUTCDate(start.getUTCDate() - startDow);

    const gamesByDate = new Map<string, ScheduledGame[]>();
    for (const g of this.filteredGames) {
      if (!gamesByDate.has(g.date)) gamesByDate.set(g.date, []);
      gamesByDate.get(g.date)!.push(g);
    }

    const draftDates = this.franchise ? this.franchiseService.getDraftDates(this.franchise) : undefined;
    const days: CalendarDay[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      let draftLabel: string | undefined;
      if (draftDates && dateStr === draftDates.day1) draftLabel = 'NHL Draft: Rd 1';
      else if (draftDates && dateStr === draftDates.day2) draftLabel = 'NHL Draft: Rds 2+';
      days.push({
        dateStr,
        dayNum: d.getUTCDate(),
        inMonth: d.getUTCMonth() === this.calMonth,
        games: gamesByDate.get(dateStr) || [],
        draftLabel
      });
    }
    return days;
  }

  shiftMonth(delta: number): void {
    const d = new Date(Date.UTC(this.calYear, this.calMonth + delta, 1));
    this.calYear = d.getUTCFullYear();
    this.calMonth = d.getUTCMonth();
  }

  formatShortDate(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  getResultLabel(g: ScheduledGame): string {
    if (g.winnerTriCode === this.franchise.teamTriCode) return 'W';
    if (g.wentToOvertime || g.wentToShootout) return 'OTL';
    return 'L';
  }
}
