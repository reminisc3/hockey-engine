import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { DatabaseService } from '../../services/database.service';
import { FranchiseService, TeamCapSummary } from '../../services/franchise.service';
import {
  ContractClause,
  Franchise,
  Player,
  ScheduledGame,
  ScheduleViewMode,
  SimulatedGame,
  Team
} from '../../models/models';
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

  private cdr = inject(ChangeDetectorRef);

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
    this.busy = true;
    try {
      const count = await this.franchiseService.simCurrentPhase(this.franchise, this.teams, this.allPlayers);
      this.games = await this.db.getGames(this.franchise.id);
      this.setToast(`Simulated ${count} games. Now in ${this.phaseLabel}!`);
      if (this.franchise.phase === 'playoffs') this.selectedTab = 2;
      this.refreshDerived();
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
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
    if (!this.franchise || this.busy) return;
    this.busy = true;
    try {
      await this.franchiseService.startPlayoffs(this.franchise, this.teams);
      this.setToast('Stanley Cup Playoffs have begun!');
    } finally {
      this.busy = false;
      this.cdr.detectChanges();
    }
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
    this.busy = true;
    try {
      await this.franchiseService.startOffseason(this.franchise, this.teams, this.allPlayers);
      this.selectedTab = 5;
      this.refreshDerived();
      this.setToast(`Offseason started for ${this.franchiseService.formatSeasonLabel(this.franchise.season)}! Draft class generated.`);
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
