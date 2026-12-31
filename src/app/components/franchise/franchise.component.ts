import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { DatabaseService } from '../../services/database.service';
import { FranchiseService, TeamCapSummary } from '../../services/franchise.service';
import {
  ContractClause,
  Franchise,
  Player,
  ScheduledGame,
  ScheduleViewMode,
  SeasonPhase,
  SimulatedGame,
  Team
} from '../../models/models';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';
import { FranchiseScheduleComponent } from './franchise-schedule.component';
import { FranchisePlayoffsComponent } from './franchise-playoffs.component';
import { FranchiseContractsComponent } from './franchise-contracts.component';
import { FranchiseTradesComponent } from './franchise-trades.component';
import { FranchiseOffseasonComponent } from './franchise-offseason.component';
import { FranchiseStatsComponent } from './franchise-stats.component';

@Component({
  selector: 'app-franchise',
  templateUrl: './franchise.component.html',
  styleUrls: ['./franchise.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIcon,
    MatTabsModule,
    MatDialogModule,
    FranchiseScheduleComponent,
    FranchisePlayoffsComponent,
    FranchiseContractsComponent,
    FranchiseTradesComponent,
    FranchiseOffseasonComponent,
    FranchiseStatsComponent
  ]
})
export class FranchiseComponent implements OnInit {
  franchise?: Franchise;
  teams: Team[] = [];
  allPlayers: Player[] = [];
  roster: Player[] = [];
  games: SimulatedGame[] = [];
  capSummary: TeamCapSummary = {
    capCeiling: 95_500_000,
    capHit: 0,
    capSpace: 95_500_000,
    signedCount: 0,
    expiringCount: 0
  };

  selectedTab = 0;
  busy = false;
  toastMessage = '';
  tradeMessage = '';
  faMessage = '';

  readonly stages: { key: SeasonPhase; label: string; subtitle: string; icon: string }[] = [
    { key: 'preseason', label: 'Preseason', subtitle: '6 warmup games', icon: 'fitness_center' },
    { key: 'regular', label: 'Regular Season', subtitle: '84 games', icon: 'sports_hockey' },
    { key: 'playoffs', label: 'Playoffs', subtitle: 'Stanley Cup', icon: 'emoji_events' },
    { key: 'offseason', label: 'Offseason', subtitle: 'Draft (Jun 25–26) & FA', icon: 'event_available' }
  ];

  private cdr = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);

  constructor(
    private route: ActivatedRoute,
    private db: DatabaseService,
    public franchiseService: FranchiseService
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(async params => {
      const id = Number(params['id']);
      if (!id) return;
      await this.loadFranchise(id);
    });
  }

  async loadFranchise(id: number): Promise<void> {
    const [f, teams, players, games] = await Promise.all([
      this.db.getFranchise(id),
      this.db.getTeams(),
      this.db.getPlayers(),
      this.db.getGames(id)
    ]);

    this.teams = teams;
    this.allPlayers = players;
    this.games = games;
    this.franchise = f;

    if (f) {
      await this.franchiseService.ensureInitialized(f, teams, players);
      this.refreshDerived();
    }
    this.cdr.detectChanges();
  }

  private refreshDerived(): void {
    if (!this.franchise) return;
    this.roster = this.franchiseService.getFranchiseRoster(this.franchise, this.franchise.teamTriCode, this.allPlayers);
    this.capSummary = this.franchiseService.getTeamCapSummary(this.franchise, this.franchise.teamTriCode, this.allPlayers);
  }

  private setToast(msg: string): void {
    this.toastMessage = msg;
    this.cdr.detectChanges();
  }

  get nextScheduledGame(): ScheduledGame | undefined {
    return (this.franchise?.schedule || []).find(g => !g.played);
  }

  get preseasonPlayed(): number {
    return (this.franchise?.schedule || []).filter(g => g.phase === 'preseason' && g.played).length;
  }

  get preseasonTotal(): number {
    return (this.franchise?.schedule || []).filter(g => g.phase === 'preseason').length;
  }

  get regularTotal(): number {
    return (this.franchise?.schedule || []).filter(g => g.phase === 'regular').length;
  }

  get phaseLabel(): string {
    switch (this.franchise?.phase) {
      case 'preseason': return 'Preseason';
      case 'regular': return 'Regular Season';
      case 'playoffs': return 'Playoffs';
      case 'offseason': return 'Offseason';
      default: return 'Season';
    }
  }

  get currentStageIndex(): number {
    const idx = this.stages.findIndex(s => s.key === (this.franchise?.phase || 'regular'));
    return idx >= 0 ? idx : 0;
  }

  get draftDateLabel(): string {
    return this.franchise ? this.franchiseService.getDraftDates(this.franchise).label : '';
  }

  private async confirmAction(
    title: string,
    message: string,
    confirmText: string,
    details?: string[],
    icon = 'fast_forward'
  ): Promise<boolean> {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: { title, message, details, confirmText, cancelText: 'Cancel', confirmColor: 'primary', icon }
    });
    return !!(await firstValueFrom(ref.afterClosed()));
  }

  private buildAdvanceDetails(target: SeasonPhase): string[] {
    if (!this.franchise) return [];
    const current = this.franchise.phase || 'regular';
    const order: SeasonPhase[] = ['preseason', 'regular', 'playoffs', 'offseason'];
    const curIdx = order.indexOf(current);
    const tgtIdx = order.indexOf(target);
    const details: string[] = [];

    const remPre = (this.franchise.schedule || []).filter(g => g.phase === 'preseason' && !g.played).length;
    const remReg = (this.franchise.schedule || []).filter(g => g.phase === 'regular' && !g.played).length;

    if (curIdx <= 0 && tgtIdx >= 1 && remPre > 0) {
      details.push(`Simulate remaining ${remPre} preseason game${remPre === 1 ? '' : 's'}`);
    }
    if (curIdx <= 1 && tgtIdx >= 2 && remReg > 0) {
      details.push(`Simulate remaining ${remReg} regular season game${remReg === 1 ? '' : 's'} and finalize standings`);
    }
    if (tgtIdx === 2) {
      details.push('Seed the top 16 teams into the Stanley Cup Playoffs bracket');
    }
    if (curIdx <= 2 && tgtIdx >= 3) {
      if (!this.franchise.playoffs?.championTriCode) {
        details.push('Simulate remaining Stanley Cup Playoff rounds to crown a champion');
      }
      details.push(`Advance to Offseason (NHL Draft opens ${this.draftDateLabel})`);
    }
    return details;
  }

  async onStageClick(target: SeasonPhase): Promise<void> {
    if (!this.franchise || this.busy) return;
    const order: SeasonPhase[] = ['preseason', 'regular', 'playoffs', 'offseason'];
    const current = this.franchise.phase || 'regular';
    const curIdx = order.indexOf(current);
    const tgtIdx = order.indexOf(target);

    if (tgtIdx === curIdx) {
      if (target === 'playoffs') this.selectedTab = 2;
      else if (target === 'offseason') this.selectedTab = 5;
      else this.selectedTab = 1;
      return;
    }

    if (tgtIdx < curIdx) {
      return; // Cannot move backwards to an already completed stage
    }

    const stageName = this.stages[tgtIdx]?.label || target;
    const details = this.buildAdvanceDetails(target);
    const confirmed = await this.confirmAction(
      `Advance to ${stageName}?`,
      `Advancing straight to ${stageName} will simulate any remaining games from the previous stage(s) first.`,
      `Sim & Enter ${stageName}`,
      details
    );
    if (!confirmed) return;

    this.busy = true;
    try {
      const result = await this.franchiseService.advanceToPhase(this.franchise, target, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      if (target === 'playoffs') this.selectedTab = 2;
      else if (target === 'offseason') this.selectedTab = 5;
      else this.selectedTab = 1;

      const gamesNote = result.simulatedGames > 0 ? `Simulated ${result.simulatedGames} game${result.simulatedGames === 1 ? '' : 's'}. ` : '';
      this.setToast(`${gamesNote}Now in ${this.phaseLabel}!`);
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  // --- Sim & Schedule Actions ---
  async simNextGame(): Promise<void> {
    if (!this.franchise || this.busy) return;
    const next = this.nextScheduledGame;
    if (!next) return;
    this.busy = true;
    try {
      const sim = await this.franchiseService.simScheduledGame(this.franchise, next, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      if (sim) {
        this.setToast(`FINAL: ${sim.awayTeam.triCode} ${sim.awayTeam.goals} - ${sim.homeTeam.goals} ${sim.homeTeam.triCode}`);
      }
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async simSpecificGame(g: ScheduledGame): Promise<void> {
    if (!this.franchise || this.busy || g.played) return;
    this.busy = true;
    try {
      const sim = await this.franchiseService.simScheduledGame(this.franchise, g, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      if (sim) {
        this.setToast(`FINAL: ${sim.awayTeam.triCode} ${sim.awayTeam.goals} - ${sim.homeTeam.goals} ${sim.homeTeam.triCode}`);
      }
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async simBatch(count: number): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      const done = await this.franchiseService.simNextGames(this.franchise, count, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      this.setToast(`Simulated ${done} game${done === 1 ? '' : 's'}.`);
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async simPhase(): Promise<void> {
    if (!this.franchise || this.busy) return;
    if (this.franchise.phase === 'preseason') {
      await this.onStageClick('regular');
    } else if (this.franchise.phase === 'regular') {
      await this.onStageClick('playoffs');
    }
  }

  async onRegenerateSchedule(keepPlayed: boolean): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      await this.franchiseService.regenerateSchedule(this.franchise, this.teams, keepPlayed);
      this.setToast('Generated a fresh random Preseason + 84-game schedule!');
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onScheduleViewModeChange(mode: ScheduleViewMode): Promise<void> {
    if (!this.franchise) return;
    this.franchise.scheduleViewMode = mode;
    await this.db.updateFranchise(this.franchise);
  }

  // --- Playoffs Actions ---
  async onBeginPlayoffs(): Promise<void> {
    await this.onStageClick('playoffs');
  }

  async onSimPlayoffGame(seriesId: string): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      await this.franchiseService.simPlayoffGame(this.franchise, seriesId, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onSimPlayoffSeries(seriesId: string): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      await this.franchiseService.simPlayoffSeries(this.franchise, seriesId, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onSimPlayoffRound(): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      await this.franchiseService.simPlayoffRound(this.franchise, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      if (this.franchise.playoffs?.championTriCode) {
        this.setToast(`${this.franchise.playoffs.championName} win the Stanley Cup!`);
      }
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  // --- Contract Actions ---
  async onSaveContract(evt: {
    playerId: number;
    salary: number;
    yearsRemaining: number;
    clause: ContractClause;
    modifiedNtcList: string[];
  }): Promise<void> {
    if (!this.franchise) return;
    await this.franchiseService.updateContract(this.franchise, evt.playerId, evt);
    this.refreshDerived();
    this.setToast('Contract updated.');
  }

  async onReleasePlayer(playerId: number): Promise<void> {
    if (!this.franchise) return;
    await this.franchiseService.releasePlayerToFreeAgency(this.franchise, playerId);
    this.refreshDerived();
    this.setToast('Player released to Free Agency.');
  }

  // --- Trade Actions ---
  async onExecuteTrade(evt: {
    userPlayerIds: number[];
    targetPlayerIds: number[];
    targetTeamTriCode: string;
  }): Promise<void> {
    if (!this.franchise) return;
    const res = await this.franchiseService.executeTrade(
      this.franchise,
      evt.userPlayerIds,
      evt.targetPlayerIds,
      evt.targetTeamTriCode,
      this.allPlayers
    );
    if (res.ok) {
      this.tradeMessage = `Trade completed with ${evt.targetTeamTriCode}!`;
      this.refreshDerived();
    } else {
      this.tradeMessage = res.validation.errors[0] || 'Trade could not be completed.';
    }
    this.cdr.detectChanges();
  }

  async onRequestWaive(player: Player): Promise<void> {
    if (!this.franchise) return;
    const res = await this.franchiseService.requestClauseWaive(this.franchise, player);
    this.tradeMessage = res.message;
    this.cdr.detectChanges();
  }

  // --- Offseason / Draft / FA Actions ---
  async onStartOffseason(): Promise<void> {
    if (!this.franchise || this.busy) return;
    if (this.franchise.phase !== 'playoffs' || !this.franchise.playoffs?.championTriCode) {
      await this.onStageClick('offseason');
      return;
    }
    this.busy = true;
    try {
      await this.franchiseService.startOffseason(this.franchise, this.teams, this.allPlayers);
      this.selectedTab = 5;
      this.refreshDerived();
      this.setToast(`Offseason started for ${this.franchiseService.formatSeasonLabel(this.franchise.season)}! Draft scheduled for ${this.draftDateLabel}.`);
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onGenerateDraft(rounds: number): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      await this.franchiseService.regenerateDraftClass(this.franchise, rounds);
      this.setToast(`Generated ${rounds * 32} random draft prospects!`);
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onDraftPlayer(prospectId: number): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      const pick = await this.franchiseService.makeDraftPick(this.franchise, prospectId);
      if (pick) {
        this.setToast(`#${pick.overall} ${pick.teamTriCode} selects ${pick.playerName} (${pick.positionCode})`);
      }
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onSimDraftToUser(): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      const count = await this.franchiseService.simDraftUntilUserOrEnd(this.franchise);
      this.setToast(`Simulated ${count} picks.`);
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onSimRestOfDraft(): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      const count = await this.franchiseService.simRestOfDraft(this.franchise);
      this.setToast(`Draft completed (${count} picks simulated).`);
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onSignFa(evt: { playerId: number; salary: number; years: number; clause: ContractClause }): Promise<void> {
    if (!this.franchise) return;
    const res = await this.franchiseService.signFreeAgent(
      this.franchise,
      evt.playerId,
      this.franchise.teamTriCode,
      evt.salary,
      evt.years,
      evt.clause,
      this.allPlayers
    );
    this.faMessage = res.ok ? 'Free agent signed!' : (res.error || 'Could not sign player.');
    this.refreshDerived();
    this.cdr.detectChanges();
  }

  async onSimAiFa(): Promise<void> {
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      const count = await this.franchiseService.simAiFreeAgency(this.franchise, this.teams, this.allPlayers);
      this.faMessage = `AI teams signed ${count} free agents.`;
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }

  async onStartNewSeason(): Promise<void> {
    if (!this.franchise || this.busy) return;
    const details: string[] = [];
    if (!this.franchise.draftCompleted) {
      details.push('The NHL Draft has not been completed yet.');
    }
    details.push('A new preseason (6 games) and 84-game regular season schedule will be generated.');
    const confirmed = await this.confirmAction(
      `Start ${this.franchiseService.formatSeasonLabel(this.franchise.season)} Season?`,
      'Begin the next season and reset standings for a fresh run at the Stanley Cup.',
      'Start New Season',
      details,
      'play_arrow'
    );
    if (!confirmed) return;

    this.busy = true;
    try {
      await this.franchiseService.startNewSeason(this.franchise, this.teams);
      this.selectedTab = 1;
      this.refreshDerived();
      this.setToast(`New season ${this.franchiseService.formatSeasonLabel(this.franchise.season)} ready!`);
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
  }
}
