import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { Franchise, Player, PlayerContract, Team } from '../../models/models';
import { FranchiseService, TradeValidationResult } from '../../services/franchise.service';

@Component({
  selector: 'app-franchise-trades',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIcon, MatFormField, MatLabel, MatSelect, MatOption],
  template: `
    <div class="trades-wrapper">
      <div class="trade-grid">
        <mat-card class="team-col">
          <h3>{{ franchise.teamTriCode }} &mdash; Your Assets</h3>
          <p class="subtitle">Selected: {{ selectedUserIds.size }} &bull; Value: {{ validation.userSentValue }} &bull; Cap Out: {{ franchiseService.formatMoney(validation.userSentSalary) }}</p>
          <div class="asset-list">
            @for (p of userRoster; track p.id) {
              <button
                type="button"
                class="asset-row"
                [class.selected]="selectedUserIds.has(p.id)"
                (click)="toggleUserPlayer(p.id)"
              >
                <div class="asset-main">
                  <strong>{{ p.fullName }}</strong>
                  <span class="meta">{{ p.positionCode }} &bull; {{ franchiseService.formatMoney(contractOf(p).salary) }} ({{ contractOf(p).yearsRemaining }}y)</span>
                </div>
                <div class="asset-right">
                  @if (contractOf(p).clause !== 'NONE') {
                    <span class="clause-tag" [class.waived]="contractOf(p).clauseWaived">
                      {{ contractOf(p).clause }}{{ contractOf(p).clauseWaived ? '*' : '' }}
                    </span>
                  }
                  <span class="ovr">{{ p.attributes?.overall ?? 75 }}</span>
                </div>
              </button>
            }
          </div>
        </mat-card>

        <mat-card class="team-col">
          <div class="partner-head">
            <h3>Trade Partner</h3>
            <mat-form-field appearance="outline" class="partner-select">
              <mat-label>Team</mat-label>
              <mat-select [(ngModel)]="targetTeamTriCode" (ngModelChange)="onPartnerChange()">
                @for (t of otherTeams; track t.triCode) {
                  <mat-option [value]="t.triCode">{{ t.triCode }} &mdash; {{ t.fullName }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          <p class="subtitle">Selected: {{ selectedTargetIds.size }} &bull; Value: {{ validation.userReceivedValue }} &bull; Cap In: {{ franchiseService.formatMoney(validation.userReceivedSalary) }}</p>
          <div class="asset-list">
            @for (p of targetRoster; track p.id) {
              <button
                type="button"
                class="asset-row"
                [class.selected]="selectedTargetIds.has(p.id)"
                (click)="toggleTargetPlayer(p.id)"
              >
                <div class="asset-main">
                  <strong>{{ p.fullName }}</strong>
                  <span class="meta">{{ p.positionCode }} &bull; {{ franchiseService.formatMoney(contractOf(p).salary) }} ({{ contractOf(p).yearsRemaining }}y)</span>
                </div>
                <div class="asset-right">
                  @if (contractOf(p).clause !== 'NONE') {
                    <span class="clause-tag" [class.waived]="contractOf(p).clauseWaived">
                      {{ contractOf(p).clause }}{{ contractOf(p).clauseWaived ? '*' : '' }}
                    </span>
                  }
                  <span class="ovr">{{ p.attributes?.overall ?? 75 }}</span>
                </div>
              </button>
            }
          </div>
        </mat-card>
      </div>

      <mat-card class="summary-card">
        <div class="value-bar-row">
          <span>{{ franchise.teamTriCode }} Sends ({{ validation.userSentValue }})</span>
          <div class="meter">
            <div class="meter-fill" [style.width.%]="valueRatio"></div>
          </div>
          <span>{{ targetTeamTriCode }} Sends ({{ validation.userReceivedValue }})</span>
        </div>

        @if (statusMessage) {
          <div class="msg-banner info">{{ statusMessage }}</div>
        }

        @for (err of validation.errors; track err) {
          <div class="msg-banner error">
            <mat-icon>block</mat-icon>
            <span>{{ err }}</span>
          </div>
        }

        @for (bp of validation.blockedClausePlayers; track bp.player.id) {
          <div class="waive-row">
            <span>Ask <strong>{{ bp.player.fullName }}</strong> to waive their {{ bp.contract.clause }}?</span>
            <button mat-stroked-button color="primary" (click)="requestWaive.emit(bp.player)">
              Request Waiver
            </button>
          </div>
        }

        @for (w of validation.warnings; track w) {
          <div class="msg-banner warn">
            <mat-icon>warning</mat-icon>
            <span>{{ w }}</span>
          </div>
        }

        <div class="trade-actions">
          <div class="cap-preview">
            <span>Your Cap After: <strong [class.neg]="validation.userCapAfter < 0">{{ franchiseService.formatMoney(validation.userCapAfter) }}</strong></span>
            <span>{{ targetTeamTriCode }} Cap After: <strong [class.neg]="validation.targetCapAfter < 0">{{ franchiseService.formatMoney(validation.targetCapAfter) }}</strong></span>
          </div>
          <div class="btns">
            <button mat-stroked-button (click)="clearSelection()">Clear</button>
            <button mat-flat-button color="primary" [disabled]="!validation.valid" (click)="submitTrade()">
              <mat-icon>swap_horiz</mat-icon>
              Execute Trade
            </button>
          </div>
        </div>
      </mat-card>

      @if ((franchise.tradeHistory || []).length > 0) {
        <mat-card class="history-card">
          <h3>Trade History</h3>
          <div class="history-list">
            @for (tr of franchise.tradeHistory; track tr.id) {
              <div class="history-row">
                <span class="date">{{ tr.season }} &bull; {{ tr.date }}</span>
                <div class="swap">
                  <span><strong>{{ tr.fromTeamTriCode }}:</strong> {{ formatAssets(tr.sentAssets) }}</span>
                  <mat-icon>swap_horiz</mat-icon>
                  <span><strong>{{ tr.toTeamTriCode }}:</strong> {{ formatAssets(tr.receivedAssets) }}</span>
                </div>
              </div>
            }
          </div>
        </mat-card>
      }
    </div>
  `,
  styles: [`
    .trades-wrapper { display: flex; flex-direction: column; gap: 1rem; }
    .trade-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; }
    .team-col, .summary-card, .history-card { padding: 1rem; }
    .team-col h3, .history-card h3 { margin: 0 0 0.2rem; }
    .subtitle { margin: 0 0 0.75rem; font-size: 0.8rem; color: var(--mat-sys-on-surface-variant); }
    .partner-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .partner-select { width: 170px; }
    .asset-list { max-height: 360px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.35rem; }
    .asset-row {
      width: 100%;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 6px;
      background: var(--mat-sys-surface-container-low);
      color: inherit;
      padding: 0.5rem 0.65rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      text-align: left;
      &.selected {
        border-color: var(--mat-sys-primary);
        background: color-mix(in srgb, var(--mat-sys-primary) 16%, transparent);
      }
    }
    .asset-main { display: flex; flex-direction: column; .meta { font-size: 0.75rem; color: var(--mat-sys-on-surface-variant); } }
    .asset-right { display: flex; align-items: center; gap: 0.45rem; }
    .clause-tag {
      font-size: 0.66rem;
      font-weight: 700;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: color-mix(in srgb, #ef4444 18%, transparent);
      color: #dc2626;
      &.waived { text-decoration: line-through; opacity: 0.6; }
    }
    .ovr { font-weight: 800; color: var(--mat-sys-primary); }
    .value-bar-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.82rem;
      font-weight: 600;
      margin-bottom: 0.75rem;
      .meter {
        flex: 1;
        height: 10px;
        border-radius: 99px;
        background: var(--mat-sys-surface-container-highest);
        overflow: hidden;
      }
      .meter-fill { height: 100%; background: var(--mat-sys-primary); transition: width 0.2s ease; }
    }
    .msg-banner {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
      font-size: 0.82rem;
      margin-bottom: 0.5rem;
      mat-icon { font-size: 18px; width: 18px; height: 18px; }
      &.error { background: color-mix(in srgb, #ef4444 14%, transparent); color: #dc2626; }
      &.warn { background: color-mix(in srgb, #f59e0b 16%, transparent); color: #b45309; }
      &.info { background: color-mix(in srgb, var(--mat-sys-primary) 14%, transparent); color: var(--mat-sys-primary); }
    }
    .waive-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.45rem 0.75rem;
      margin-bottom: 0.5rem;
      border-radius: 6px;
      background: var(--mat-sys-surface-container);
      font-size: 0.84rem;
    }
    .trade-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-top: 0.5rem;
    }
    .cap-preview { display: flex; gap: 1rem; font-size: 0.82rem; .neg { color: #dc2626; } }
    .btns { display: flex; gap: 0.5rem; }
    .history-list { display: flex; flex-direction: column; gap: 0.4rem; }
    .history-row {
      padding: 0.5rem 0.65rem;
      border-radius: 6px;
      background: var(--mat-sys-surface-container);
      font-size: 0.82rem;
      .date { font-size: 0.72rem; color: var(--mat-sys-on-surface-variant); display: block; margin-bottom: 0.2rem; }
      .swap { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }
    }
  `]
})
export class FranchiseTradesComponent implements OnChanges {
  @Input({ required: true }) franchise!: Franchise;
  @Input() teams: Team[] = [];
  @Input() allPlayers: Player[] = [];
  @Input() statusMessage = '';
  @Output() executeTrade = new EventEmitter<{
    userPlayerIds: number[];
    targetPlayerIds: number[];
    targetTeamTriCode: string;
  }>();
  @Output() requestWaive = new EventEmitter<Player>();

  targetTeamTriCode = '';
  selectedUserIds = new Set<number>();
  selectedTargetIds = new Set<number>();

  constructor(public franchiseService: FranchiseService) {}

  ngOnChanges(): void {
    if (!this.targetTeamTriCode && this.otherTeams.length) {
      this.targetTeamTriCode = this.otherTeams[0].triCode;
    }
  }

  get otherTeams(): Team[] {
    return this.teams.filter(t => t.triCode !== this.franchise.teamTriCode);
  }

  get userRoster(): Player[] {
    return this.franchiseService.getFranchiseRoster(this.franchise, this.franchise.teamTriCode, this.allPlayers);
  }

  get targetRoster(): Player[] {
    if (!this.targetTeamTriCode) return [];
    return this.franchiseService.getFranchiseRoster(this.franchise, this.targetTeamTriCode, this.allPlayers);
  }

  get validation(): TradeValidationResult {
    return this.franchiseService.validateTrade(
      this.franchise,
      Array.from(this.selectedUserIds),
      Array.from(this.selectedTargetIds),
      this.targetTeamTriCode,
      this.allPlayers
    );
  }

  get valueRatio(): number {
    const total = this.validation.userSentValue + this.validation.userReceivedValue;
    if (total === 0) return 50;
    return Math.round((this.validation.userSentValue / total) * 100);
  }

  contractOf(p: Player): PlayerContract {
    return this.franchiseService.getPlayerContract(this.franchise, p);
  }

  onPartnerChange(): void {
    this.selectedTargetIds.clear();
  }

  toggleUserPlayer(id: number): void {
    if (this.selectedUserIds.has(id)) this.selectedUserIds.delete(id);
    else this.selectedUserIds.add(id);
  }

  toggleTargetPlayer(id: number): void {
    if (this.selectedTargetIds.has(id)) this.selectedTargetIds.delete(id);
    else this.selectedTargetIds.add(id);
  }

  clearSelection(): void {
    this.selectedUserIds.clear();
    this.selectedTargetIds.clear();
  }

  submitTrade(): void {
    this.executeTrade.emit({
      userPlayerIds: Array.from(this.selectedUserIds),
      targetPlayerIds: Array.from(this.selectedTargetIds),
      targetTeamTriCode: this.targetTeamTriCode
    });
    this.clearSelection();
  }

  formatAssets(assets: { fullName: string; overall: number }[]): string {
    return assets.map(a => `${a.fullName} (${a.overall})`).join(', ');
  }
}
