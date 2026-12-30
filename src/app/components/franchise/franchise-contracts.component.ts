import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { ContractClause, Franchise, Player, PlayerContract, Team } from '../../models/models';
import { FranchiseService, TeamCapSummary } from '../../services/franchise.service';

@Component({
  selector: 'app-franchise-contracts',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterLink, MatCardModule, MatButtonModule,
    MatIcon, MatProgressBarModule, MatFormField, MatLabel, MatInput, MatSelect, MatOption
  ],
  template: `
    <div class="contracts-wrapper">
      <mat-card class="cap-card">
        <div class="cap-row">
          <div>
            <h3>Salary Cap Overview</h3>
            <p class="subtitle">
              {{ franchise.salaryCapEnabled ? 'Hard Cap Enabled' : 'Cap Disabled (Flexible)' }} &bull;
              {{ cap.signedCount }} Signed &bull; {{ cap.expiringCount }} Expiring
            </p>
          </div>
          <div class="cap-figures">
            <div class="cap-fig">
              <span class="lbl">Cap Hit</span>
              <strong>{{ franchiseService.formatMoney(cap.capHit) }}</strong>
            </div>
            <div class="cap-fig">
              <span class="lbl">Ceiling</span>
              <strong>{{ franchiseService.formatMoney(cap.capCeiling) }}</strong>
            </div>
            <div class="cap-fig" [class.over]="cap.capSpace < 0" [class.ok]="cap.capSpace >= 0">
              <span class="lbl">Cap Space</span>
              <strong>{{ franchiseService.formatMoney(cap.capSpace) }}</strong>
            </div>
          </div>
        </div>
        <mat-progress-bar
          mode="determinate"
          [value]="capPercent"
          [color]="cap.capSpace < 0 ? 'warn' : 'primary'"
        ></mat-progress-bar>
      </mat-card>

      @if (editingPlayer; as ep) {
        <mat-card class="editor-card">
          <div class="editor-head">
            <div>
              <h3>Edit Contract &mdash; {{ ep.fullName }}</h3>
              <p class="subtitle">
                {{ ep.positionCode }} &bull; Age {{ ep.currentAge || 25 }} &bull; OVR {{ ep.attributes?.overall ?? 75 }} &bull;
                Fair Market: {{ franchiseService.formatMoney(suggested.salary) }} &times; {{ suggested.years }} yrs
                ({{ suggested.clause }})
              </p>
            </div>
            <button mat-icon-button (click)="cancelEdit()" aria-label="Close editor">
              <mat-icon>close</mat-icon>
            </button>
          </div>

          <div class="editor-grid">
            <mat-form-field appearance="outline">
              <mat-label>AAV Salary ($)</mat-label>
              <input matInput type="number" [(ngModel)]="editSalary" step="250000" min="775000" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Years Remaining</mat-label>
              <input matInput type="number" [(ngModel)]="editYears" min="1" max="8" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Trade Protection Clause</mat-label>
              <mat-select [(ngModel)]="editClause">
                <mat-option value="NONE">None</mat-option>
                <mat-option value="M-NTC">M-NTC (Modified No-Trade)</mat-option>
                <mat-option value="NTC">NTC (Full No-Trade)</mat-option>
                <mat-option value="NMC">NMC (No-Movement)</mat-option>
              </mat-select>
            </mat-form-field>

            @if (editClause === 'M-NTC') {
              <mat-form-field appearance="outline" class="span-2">
                <mat-label>No-Trade Team List</mat-label>
                <mat-select [(ngModel)]="editNoTradeList" multiple>
                  @for (t of otherTeams; track t.triCode) {
                    <mat-option [value]="t.triCode">{{ t.triCode }} &mdash; {{ t.fullName }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
          </div>

          <div class="editor-actions">
            <button mat-button (click)="applyRecommended()">Use Fair Market</button>
            <button mat-button color="warn" (click)="onRelease(ep)">Release to FA</button>
            <span class="spacer"></span>
            <button mat-stroked-button (click)="cancelEdit()">Cancel</button>
            <button mat-flat-button color="primary" (click)="saveEdit()">Save Contract</button>
          </div>
        </mat-card>
      }

      <mat-card class="roster-card">
        <div class="roster-head">
          <h3>Roster &amp; Contracts ({{ filteredRoster.length }})</h3>
          <mat-form-field appearance="outline" class="pos-filter">
            <mat-label>Position</mat-label>
            <mat-select [(ngModel)]="posFilter">
              <mat-option value="ALL">All</mat-option>
              <mat-option value="F">Forwards</mat-option>
              <mat-option value="D">Defense</mat-option>
              <mat-option value="G">Goalies</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="left">Player</th>
                <th>Pos</th>
                <th>Age</th>
                <th>OVR</th>
                <th>AAV</th>
                <th>Yrs</th>
                <th>Clause</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              @for (p of filteredRoster; track p.id) {
                <tr>
                  <td class="left">
                    <a class="player-link" [routerLink]="['/player', p.id]">{{ p.fullName }}</a>
                  </td>
                  <td>{{ p.positionCode }}</td>
                  <td>{{ p.currentAge || 25 }}</td>
                  <td class="ovr">{{ p.attributes?.overall ?? 75 }}</td>
                  <td>{{ franchiseService.formatMoney(contractOf(p).salary) }}</td>
                  <td>
                    <span [class.expiring]="contractOf(p).yearsRemaining <= 1">
                      {{ contractOf(p).yearsRemaining }} yr
                    </span>
                  </td>
                  <td>
                    <span
                      class="clause-badge"
                      [class.nmc]="contractOf(p).clause === 'NMC'"
                      [class.ntc]="contractOf(p).clause === 'NTC'"
                      [class.mntc]="contractOf(p).clause === 'M-NTC'"
                      [class.waived]="contractOf(p).clauseWaived"
                    >
                      {{ contractLabel(contractOf(p)) }}
                    </span>
                  </td>
                  <td>
                    <button mat-stroked-button class="tiny-btn" (click)="startEdit(p)">Manage</button>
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
    .contracts-wrapper { display: flex; flex-direction: column; gap: 1rem; }
    .cap-card, .editor-card, .roster-card { padding: 1rem; }
    .cap-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 0.75rem;
      h3 { margin: 0; }
    }
    .subtitle { margin: 0.15rem 0 0; font-size: 0.84rem; color: var(--mat-sys-on-surface-variant); }
    .cap-figures { display: flex; gap: 1.25rem; flex-wrap: wrap; }
    .cap-fig {
      display: flex;
      flex-direction: column;
      .lbl { font-size: 0.72rem; color: var(--mat-sys-on-surface-variant); }
      strong { font-size: 1.05rem; }
      &.over strong { color: #dc2626; }
      &.ok strong { color: #16a34a; }
    }
    .editor-card { border: 1px solid var(--mat-sys-primary); }
    .editor-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 0.75rem;
      h3 { margin: 0; }
    }
    .editor-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0.75rem;
      .span-2 { grid-column: span 2; }
    }
    .editor-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      .spacer { flex: 1; }
    }
    .roster-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      h3 { margin: 0; }
      .pos-filter { width: 140px; }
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
      th { font-size: 0.74rem; color: var(--mat-sys-on-surface-variant); }
      .ovr { font-weight: 800; color: var(--mat-sys-primary); }
      .expiring { color: #d97706; font-weight: 700; }
    }
    .player-link { color: inherit; text-decoration: none; font-weight: 600; &:hover { text-decoration: underline; } }
    .clause-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      background: var(--mat-sys-surface-container-highest);
      color: var(--mat-sys-on-surface-variant);
    }
    .clause-badge.nmc { background: color-mix(in srgb, #ef4444 20%, transparent); color: #dc2626; }
    .clause-badge.ntc { background: color-mix(in srgb, #f59e0b 20%, transparent); color: #b45309; }
    .clause-badge.mntc { background: color-mix(in srgb, #3b82f6 20%, transparent); color: #2563eb; }
    .clause-badge.waived { opacity: 0.6; text-decoration: line-through; }
    .tiny-btn { height: 28px; line-height: 28px; font-size: 0.78rem; padding: 0 0.65rem; }
  `]
})
export class FranchiseContractsComponent {
  @Input({ required: true }) franchise!: Franchise;
  @Input() roster: Player[] = [];
  @Input() teams: Team[] = [];
  @Input() cap!: TeamCapSummary;
  @Output() saveContract = new EventEmitter<{
    playerId: number;
    salary: number;
    yearsRemaining: number;
    clause: ContractClause;
    modifiedNtcList: string[];
  }>();
  @Output() releasePlayer = new EventEmitter<number>();

  posFilter: 'ALL' | 'F' | 'D' | 'G' = 'ALL';
  editingPlayer?: Player;
  editSalary = 1_000_000;
  editYears = 2;
  editClause: ContractClause = 'NONE';
  editNoTradeList: string[] = [];
  suggested = { salary: 1_000_000, years: 2, clause: 'NONE' as ContractClause };

  constructor(public franchiseService: FranchiseService) {}

  get capPercent(): number {
    if (!this.cap?.capCeiling) return 0;
    return Math.min(100, Math.round((this.cap.capHit / this.cap.capCeiling) * 100));
  }

  get otherTeams(): Team[] {
    return this.teams.filter(t => t.triCode !== this.franchise.teamTriCode);
  }

  get filteredRoster(): Player[] {
    return this.roster.filter(p => {
      if (this.posFilter === 'ALL') return true;
      if (this.posFilter === 'F') return ['C', 'LW', 'RW', 'L', 'R'].includes(p.positionCode);
      return p.positionCode === this.posFilter;
    });
  }

  contractOf(p: Player): PlayerContract {
    return this.franchiseService.getPlayerContract(this.franchise, p);
  }

  contractLabel(c: PlayerContract): string {
    if (c.clause === 'NONE') return '—';
    const base = c.clause === 'M-NTC' ? `M-NTC (${c.modifiedNtcList?.length ?? c.modifiedNtcTeams ?? 0})` : c.clause;
    return c.clauseWaived ? `${base} (Waived)` : base;
  }

  startEdit(p: Player): void {
    const c = this.contractOf(p);
    this.editingPlayer = p;
    this.editSalary = c.salary;
    this.editYears = Math.max(1, c.yearsRemaining);
    this.editClause = c.clause;
    this.editNoTradeList = [...(c.modifiedNtcList || [])];
    this.suggested = this.franchiseService.suggestedContract(p);
  }

  applyRecommended(): void {
    this.editSalary = this.suggested.salary;
    this.editYears = this.suggested.years;
    this.editClause = this.suggested.clause;
  }

  saveEdit(): void {
    if (!this.editingPlayer) return;
    this.saveContract.emit({
      playerId: this.editingPlayer.id,
      salary: this.editSalary,
      yearsRemaining: this.editYears,
      clause: this.editClause,
      modifiedNtcList: this.editClause === 'M-NTC' ? this.editNoTradeList : []
    });
    this.editingPlayer = undefined;
  }

  onRelease(p: Player): void {
    this.releasePlayer.emit(p.id);
    this.editingPlayer = undefined;
  }

  cancelEdit(): void {
    this.editingPlayer = undefined;
  }
}
