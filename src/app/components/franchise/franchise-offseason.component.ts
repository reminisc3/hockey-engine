import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { ContractClause, DraftProspect, Franchise, Player } from '../../models/models';
import { FranchiseService } from '../../services/franchise.service';

@Component({
  selector: 'app-franchise-offseason',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatButtonToggleModule,
    MatIcon, MatFormField, MatLabel, MatInput, MatSelect, MatOption
  ],
  template: `
    <div class="offseason-wrapper">
      <div class="top-bar">
        <mat-button-toggle-group [(ngModel)]="subTab" aria-label="Offseason section">
          <mat-button-toggle value="draft">
            <mat-icon>school</mat-icon>
            NHL Draft
          </mat-button-toggle>
          <mat-button-toggle value="fa">
            <mat-icon>person_add</mat-icon>
            Free Agency ({{ freeAgents.length }})
          </mat-button-toggle>
        </mat-button-toggle-group>

        @if (franchise.phase === 'offseason') {
          <button mat-flat-button color="primary" (click)="startNewSeason.emit()" [disabled]="busy">
            <mat-icon>play_arrow</mat-icon>
            Start Next Season (Preseason + 84 GP)
          </button>
        }
      </div>

      @if (subTab === 'draft') {
        <mat-card class="panel">
          @if (!isDraftOpen) {
            <div class="draft-locked-banner">
              <mat-icon>event</mat-icon>
              <div>
                <strong>NHL Entry Draft is locked until the Offseason</strong>
                <p>
                  Scheduled for <strong>{{ draftDates.label }}</strong> (Day 1: Round 1 on June 25 &bull; Day 2: Rounds 2–{{ franchise.draftRounds || 3 }} on June 26).
                  Finish the regular season and Stanley Cup Playoffs to open the draft.
                </p>
              </div>
              <span class="date-chip">June 25–26, {{ draftDates.year }}</span>
            </div>
          }

          <div class="panel-head">
            <div>
              <div class="draft-title-row">
                <h3>NHL Entry Draft &bull; {{ draftDates.year }}</h3>
                <span class="date-pill">
                  <mat-icon>calendar_today</mat-icon>
                  {{ isDraftOpen ? currentDraftDay.dateLabel + ' (' + currentDraftDay.roundsLabel + ')' : draftDates.label }}
                </span>
              </div>
              <p class="subtitle">
                @if (!isDraftOpen) {
                  Previewing upcoming prospect class. Drafting unlocks in the Offseason on June 25–26, {{ draftDates.year }}.
                } @else if (franchise.draftCompleted) {
                  Draft Complete! {{ (franchise.draftLog || []).length }} players selected.
                } @else if (onTheClock) {
                  Pick #{{ (franchise.draftPickIndex || 0) + 1 }} &mdash;
                  <strong [class.user-clock]="onTheClock === franchise.teamTriCode">
                    {{ onTheClock }} {{ onTheClock === franchise.teamTriCode ? '(YOU ARE ON THE CLOCK)' : 'on the clock' }}
                  </strong>
                }
              </p>
            </div>

            <div class="draft-controls">
              @if (isDraftOpen) {
                <mat-form-field appearance="outline" class="rounds-field">
                  <mat-label>Rounds</mat-label>
                  <mat-select [(ngModel)]="draftRounds">
                    <mat-option [value]="1">1 Rd (32)</mat-option>
                    <mat-option [value]="2">2 Rds (64)</mat-option>
                    <mat-option [value]="3">3 Rds (96)</mat-option>
                    <mat-option [value]="5">5 Rds (160)</mat-option>
                    <mat-option [value]="7">7 Rds (224)</mat-option>
                  </mat-select>
                </mat-form-field>

                <button mat-stroked-button (click)="generateDraft.emit(draftRounds)" [disabled]="busy">
                  <mat-icon>casino</mat-icon>
                  Generate Random Players
                </button>

                @if (!franchise.draftCompleted) {
                  <button mat-stroked-button (click)="simToUser.emit()" [disabled]="busy || onTheClock === franchise.teamTriCode">
                    Sim to My Pick
                  </button>
                  <button mat-flat-button color="primary" (click)="simRest.emit()" [disabled]="busy">
                    Sim Draft
                  </button>
                }
              }
            </div>
          </div>

          <div class="draft-grid">
            <div class="board-col">
              <div class="filter-row">
                <h4>Available Prospects ({{ availableProspects.length }})</h4>
                <mat-form-field appearance="outline" class="pos-field">
                  <mat-label>Pos</mat-label>
                  <mat-select [(ngModel)]="draftPosFilter">
                    <mat-option value="ALL">All</mat-option>
                    <mat-option value="C">C</mat-option>
                    <mat-option value="LW">LW</mat-option>
                    <mat-option value="RW">RW</mat-option>
                    <mat-option value="D">D</mat-option>
                    <mat-option value="G">G</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>

              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Rk</th>
                      <th class="left">Prospect</th>
                      <th>Pos</th>
                      <th>Nat</th>
                      <th>Tier</th>
                      <th>OVR</th>
                      <th>POT</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (p of availableProspects.slice(0, 60); track p.id) {
                      <tr>
                        <td>{{ p.rank }}</td>
                        <td class="left">
                          <strong>{{ p.fullName }}</strong>
                          <span class="sub-meta">{{ p.height }} &bull; {{ p.weightInPounds }} lbs &bull; {{ p.age }}y</span>
                        </td>
                        <td>{{ p.positionCode }}</td>
                        <td>{{ p.nationality }}</td>
                        <td><span class="tier-pill">{{ p.projectedTier }}</span></td>
                        <td class="ovr">{{ p.overall }}</td>
                        <td class="pot">{{ p.potential }}</td>
                        <td>
                          <button
                            mat-flat-button
                            color="primary"
                            class="tiny-btn"
                            (click)="draftPlayer.emit(p.id)"
                            [disabled]="busy || franchise.draftCompleted || !isDraftOpen"
                          >
                            {{ isDraftOpen ? 'Draft' : 'Locked' }}
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div class="log-col">
              <h4>Recent Selections</h4>
              <div class="pick-log">
                @for (pick of (franchise.draftLog || []).slice(0, 32); track pick.overall) {
                  <div class="log-row" [class.my-pick]="pick.teamTriCode === franchise.teamTriCode">
                    <span class="pick-num">#{{ pick.overall }}</span>
                    <div class="pick-info">
                      <strong>{{ pick.playerName }}</strong>
                      <span>{{ pick.positionCode }} &bull; OVR {{ pick.overallRating }} / POT {{ pick.potential }}</span>
                    </div>
                    <span class="pick-team">{{ pick.teamTriCode }}</span>
                  </div>
                } @empty {
                  <p class="muted">No picks made yet. Click "Draft" on a prospect or simulate picks.</p>
                }
              </div>
            </div>
          </div>
        </mat-card>
      } @else {
        <mat-card class="panel">
          <div class="panel-head">
            <div>
              <h3>Free Agency Market</h3>
              <p class="subtitle">Sign unsigned UFAs &amp; RFAs directly to {{ franchise.teamTriCode }} or let AI teams fill rosters.</p>
            </div>
            <button mat-stroked-button (click)="simAiFa.emit()" [disabled]="busy || freeAgents.length === 0">
              <mat-icon>auto_awesome</mat-icon>
              AI Sign Top FAs
            </button>
          </div>

          @if (signingPlayer; as sp) {
            <div class="sign-box">
              <div class="sign-head">
                <strong>Offer Contract to {{ sp.fullName }} ({{ sp.positionCode }}, OVR {{ sp.attributes?.overall ?? 75 }})</strong>
                <button mat-icon-button (click)="signingPlayer = undefined"><mat-icon>close</mat-icon></button>
              </div>
              <div class="sign-fields">
                <mat-form-field appearance="outline">
                  <mat-label>AAV Salary ($)</mat-label>
                  <input matInput type="number" [(ngModel)]="offerSalary" step="250000" min="775000" />
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Term (Years)</mat-label>
                  <input matInput type="number" [(ngModel)]="offerYears" min="1" max="8" />
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Clause</mat-label>
                  <mat-select [(ngModel)]="offerClause">
                    <mat-option value="NONE">None</mat-option>
                    <mat-option value="M-NTC">M-NTC</mat-option>
                    <mat-option value="NTC">NTC</mat-option>
                    <mat-option value="NMC">NMC</mat-option>
                  </mat-select>
                </mat-form-field>
                <button mat-flat-button color="primary" (click)="confirmSign()">Sign Player</button>
              </div>
            </div>
          }

          @if (faMessage) {
            <p class="fa-msg">{{ faMessage }}</p>
          }

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="left">Player</th>
                  <th>Pos</th>
                  <th>Age</th>
                  <th>OVR</th>
                  <th>Ask AAV</th>
                  <th>Ask Yrs</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (p of freeAgents.slice(0, 60); track p.id) {
                  <tr>
                    <td class="left"><strong>{{ p.fullName }}</strong></td>
                    <td>{{ p.positionCode }}</td>
                    <td>{{ p.currentAge || 26 }}</td>
                    <td class="ovr">{{ p.attributes?.overall ?? 75 }}</td>
                    <td>{{ franchiseService.formatMoney(askOf(p).salary) }}</td>
                    <td>{{ askOf(p).years }} yr</td>
                    <td><span class="tier-pill">{{ (franchise.contracts?.[p.id]?.status || 'ufa') | uppercase }}</span></td>
                    <td>
                      <button mat-stroked-button color="primary" class="tiny-btn" (click)="openSign(p)">Offer</button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="muted">No free agents available yet. Expiring players enter Free Agency at the start of the offseason, or you can release players from Roster &amp; Contracts.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </mat-card>
      }
    </div>
  `,
  styles: [`
    .offseason-wrapper { display: flex; flex-direction: column; gap: 1rem; }
    .top-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.75rem; }
    .panel { padding: 1rem; }
    .panel-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
      h3 { margin: 0; }
    }
    .subtitle { margin: 0.15rem 0 0; font-size: 0.84rem; color: var(--mat-sys-on-surface-variant); }
    .user-clock { color: var(--mat-sys-primary); }
    .draft-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
    .rounds-field { width: 130px; }
    .pos-field { width: 100px; }
    .draft-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(240px, 1fr); gap: 1rem; }
    @media (max-width: 860px) { .draft-grid { grid-template-columns: 1fr; } }
    .filter-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; h4 { margin: 0; } }
    .log-col h4 { margin: 0 0 0.5rem; }
    .pick-log { max-height: 460px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.35rem; }
    .log-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.45rem 0.6rem;
      border-radius: 6px;
      background: var(--mat-sys-surface-container);
      font-size: 0.8rem;
      &.my-pick { border-left: 3px solid var(--mat-sys-primary); }
      .pick-num { font-weight: 800; min-width: 30px; color: var(--mat-sys-on-surface-variant); }
      .pick-info { flex: 1; display: flex; flex-direction: column; span { font-size: 0.72rem; color: var(--mat-sys-on-surface-variant); } }
      .pick-team { font-weight: 800; color: var(--mat-sys-primary); }
    }
    .table-wrap { overflow-x: auto; max-height: 460px; overflow-y: auto; }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.83rem;
      th, td { padding: 0.42rem 0.45rem; text-align: center; border-bottom: 1px solid var(--mat-sys-outline-variant); white-space: nowrap; }
      th.left, td.left { text-align: left; }
      th { font-size: 0.72rem; color: var(--mat-sys-on-surface-variant); }
      .sub-meta { display: block; font-size: 0.7rem; color: var(--mat-sys-on-surface-variant); }
      .ovr { font-weight: 800; color: var(--mat-sys-primary); }
      .pot { font-weight: 700; color: #16a34a; }
    }
    .tier-pill {
      font-size: 0.68rem;
      font-weight: 700;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      background: var(--mat-sys-surface-container-highest);
    }
    .tiny-btn { height: 26px; line-height: 26px; font-size: 0.74rem; padding: 0 0.55rem; min-width: 0; }
    .draft-locked-banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.85rem;
      padding: 0.85rem 1rem;
      border-radius: 10px;
      margin-bottom: 1rem;
      background: color-mix(in srgb, #f59e0b 15%, transparent);
      border: 1px solid color-mix(in srgb, #f59e0b 55%, transparent);
      mat-icon { color: #d97706; }
      strong { display: block; font-size: 0.92rem; }
      p { margin: 0.15rem 0 0; font-size: 0.82rem; color: var(--mat-sys-on-surface-variant); }
      .date-chip {
        margin-left: auto;
        font-size: 0.78rem;
        font-weight: 700;
        padding: 0.3rem 0.65rem;
        border-radius: 99px;
        background: var(--mat-sys-surface-container-highest);
      }
    }
    .draft-title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.6rem;
    }
    .date-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.2rem 0.55rem;
      border-radius: 99px;
      background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      mat-icon { font-size: 14px; width: 14px; height: 14px; }
    }
    .sign-box {
      padding: 0.75rem;
      border-radius: 8px;
      border: 1px solid var(--mat-sys-primary);
      background: var(--mat-sys-surface-container-low);
      margin-bottom: 0.75rem;
    }
    .sign-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
    .sign-fields { display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; }
    .fa-msg { font-size: 0.85rem; font-weight: 600; color: var(--mat-sys-primary); }
    .muted { color: var(--mat-sys-on-surface-variant); font-size: 0.84rem; padding: 0.5rem; }
  `]
})
export class FranchiseOffseasonComponent {
  @Input({ required: true }) franchise!: Franchise;
  @Input() allPlayers: Player[] = [];
  @Input() busy = false;
  @Input() faMessage = '';
  @Output() generateDraft = new EventEmitter<number>();
  @Output() draftPlayer = new EventEmitter<number>();
  @Output() simToUser = new EventEmitter<void>();
  @Output() simRest = new EventEmitter<void>();
  @Output() signFa = new EventEmitter<{ playerId: number; salary: number; years: number; clause: ContractClause }>();
  @Output() simAiFa = new EventEmitter<void>();
  @Output() startNewSeason = new EventEmitter<void>();

  subTab: 'draft' | 'fa' = 'draft';
  draftRounds = 3;
  draftPosFilter = 'ALL';

  signingPlayer?: Player;
  offerSalary = 1_500_000;
  offerYears = 2;
  offerClause: ContractClause = 'NONE';

  constructor(public franchiseService: FranchiseService) {}

  get onTheClock(): string | undefined {
    return this.franchiseService.getCurrentDraftTeam(this.franchise);
  }

  get isDraftOpen(): boolean {
    return this.franchiseService.isDraftAvailable(this.franchise);
  }

  get draftDates() {
    return this.franchiseService.getDraftDates(this.franchise);
  }

  get currentDraftDay() {
    return this.franchiseService.getCurrentDraftDay(this.franchise);
  }

  get availableProspects(): DraftProspect[] {
    return (this.franchise.draftClass || [])
      .filter(p => !p.draftedByTriCode)
      .filter(p => this.draftPosFilter === 'ALL' || p.positionCode === this.draftPosFilter)
      .sort((a, b) => a.rank - b.rank);
  }

  get freeAgents(): Player[] {
    return this.franchiseService.getFreeAgents(this.franchise, this.allPlayers);
  }

  askOf(p: Player) {
    return this.franchiseService.suggestedContract(p);
  }

  openSign(p: Player): void {
    const ask = this.askOf(p);
    this.signingPlayer = p;
    this.offerSalary = ask.salary;
    this.offerYears = ask.years;
    this.offerClause = ask.clause;
  }

  confirmSign(): void {
    if (!this.signingPlayer) return;
    this.signFa.emit({
      playerId: this.signingPlayer.id,
      salary: this.offerSalary,
      years: this.offerYears,
      clause: this.offerClause
    });
    this.signingPlayer = undefined;
  }
}
