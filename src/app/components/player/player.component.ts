import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { Player } from '../../models/player';
import { Team } from '../../models/team';
import { SeasonStats } from '../../models/season-stats';
import { SimulatedGame, SimPlayerBoxScore } from '../../models/simulated-game';
import { DatabaseService } from '../../services/database.service';
import { PlayerAttributeEditorComponent } from '../player-attribute-editor/player-attribute-editor.component';
import { PlayerAttributeDictionary } from '../../models/player-attributes';
import { GoalieAttributeDictionary } from '../../models/goalie-attributes';

export interface PlayerGameLogRow {
  gameId?: number;
  playedAt: string;
  opponent: string;
  isHome: boolean;
  result: string;
  box: SimPlayerBoxScore;
}

export interface AggregatedSimStats {
  gp: number;
  goals: number;
  assists: number;
  points: number;
  shots: number;
  hits: number;
  blocks: number;
  pim: number;
  plusMinus: number;
  faceoffsWon: number;
  faceoffsTaken: number;
  saves: number;
  shotsAgainst: number;
  goalsAgainst: number;
  savePct: number;
  gaa: number;
}

@Component({
  selector: 'app-player',
  templateUrl: './player.component.html',
  styleUrls: ['./player.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatTabsModule,
    MatCardModule,
    MatButtonModule,
    MatIcon,
    MatProgressBar,
    PlayerAttributeEditorComponent
  ]
})
export class PlayerComponent implements OnInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private routeSub?: Subscription;

  playerId!: number;
  player?: Player;
  team?: Team;
  loading = true;
  notFound = false;
  headshotFailed = false;
  bannerFailed = false;

  seasonStats: SeasonStats[] = [];
  gameLog: PlayerGameLogRow[] = [];
  simTotals: AggregatedSimStats = this.emptyTotals();
  attributeBars: { key: string; label: string; value: number; tier: string }[] = [];

  constructor(
    private route: ActivatedRoute,
    private dbService: DatabaseService
  ) {}

  ngOnInit(): void {
    this.routeSub = this.route.params.subscribe(params => {
      const id = Number(params['id']);
      if (id) {
        this.loadPlayer(id);
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  private emptyTotals(): AggregatedSimStats {
    return {
      gp: 0,
      goals: 0,
      assists: 0,
      points: 0,
      shots: 0,
      hits: 0,
      blocks: 0,
      pim: 0,
      plusMinus: 0,
      faceoffsWon: 0,
      faceoffsTaken: 0,
      saves: 0,
      shotsAgainst: 0,
      goalsAgainst: 0,
      savePct: 0,
      gaa: 0
    };
  }

  async loadPlayer(id: number): Promise<void> {
    this.playerId = id;
    this.loading = true;
    this.notFound = false;
    this.headshotFailed = false;
    this.bannerFailed = false;

    try {
      const player = await this.dbService.getPlayer(id);
      if (!player) {
        this.player = undefined;
        this.notFound = true;
        return;
      }

      this.player = player;
      const [team, seasonStats, allGames] = await Promise.all([
        player.teamId ? this.dbService.getTeam(player.teamId) : Promise.resolve(undefined),
        this.dbService.getPlayerSeasonStats(player.id),
        this.dbService.getGames()
      ]);

      this.team = team;
      this.seasonStats = seasonStats;
      this.buildAttributeBars(player);
      this.buildGameLog(player.id, allGames);
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  private buildAttributeBars(player: Player): void {
    const attrs: any = player.attributes || {};
    const dict: Record<string, string> =
      player.positionCode === 'G' ? GoalieAttributeDictionary : PlayerAttributeDictionary;

    this.attributeBars = Object.entries(dict)
      .filter(([key]) => key !== 'overall' && typeof attrs[key] === 'number')
      .map(([key, label]) => {
        const value = Number(attrs[key]);
        const tier =
          value >= 90 ? 'elite' : value >= 83 ? 'top' : value >= 75 ? 'solid' : 'depth';
        return { key, label, value, tier };
      })
      .sort((a, b) => b.value - a.value);
  }

  private buildGameLog(playerId: number, games: SimulatedGame[]): void {
    const rows: PlayerGameLogRow[] = [];
    const totals = this.emptyTotals();

    for (const game of games) {
      const homeRow = game.homePlayers.find(p => p.playerId === playerId);
      const awayRow = game.awayPlayers.find(p => p.playerId === playerId);
      const box = homeRow || awayRow;
      if (!box) continue;

      const isHome = !!homeRow;
      const myScore = isHome ? game.homeTeam.goals : game.awayTeam.goals;
      const oppScore = isHome ? game.awayTeam.goals : game.homeTeam.goals;
      const oppCode = isHome ? game.awayTeam.triCode : game.homeTeam.triCode;
      const suffix = game.wentToShootout ? '/SO' : game.wentToOvertime ? '/OT' : '';
      const won = myScore > oppScore;

      rows.push({
        gameId: game.id,
        playedAt: game.playedAt,
        opponent: isHome ? `vs ${oppCode}` : `@ ${oppCode}`,
        isHome,
        result: `${won ? 'W' : 'L'} ${myScore}-${oppScore}${suffix}`,
        box
      });

      const playedGoalie = box.positionCode !== 'G' || (box.shotsAgainst ?? 0) > 0;
      if (playedGoalie) {
        totals.gp += 1;
      }
      totals.goals += box.goals;
      totals.assists += box.assists;
      totals.points += box.points;
      totals.shots += box.shots;
      totals.hits += box.hits;
      totals.blocks += box.blocks;
      totals.pim += box.pim;
      totals.plusMinus += box.plusMinus;
      totals.faceoffsWon += box.faceoffsWon;
      totals.faceoffsTaken += box.faceoffsTaken;
      totals.saves += box.saves ?? 0;
      totals.shotsAgainst += box.shotsAgainst ?? 0;
      totals.goalsAgainst += box.goalsAgainst ?? 0;
    }

    if (totals.shotsAgainst > 0) {
      totals.savePct = totals.saves / totals.shotsAgainst;
    }
    if (totals.gp > 0 && totals.goalsAgainst >= 0) {
      totals.gaa = totals.goalsAgainst / totals.gp;
    }

    this.gameLog = rows;
    this.simTotals = totals;
  }

  get isGoalie(): boolean {
    return this.player?.positionCode === 'G';
  }

  get hasHeadshot(): boolean {
    return !!this.player?.headshot && !this.headshotFailed;
  }

  get initials(): string {
    if (!this.player) return '';
    return `${this.player.firstName?.[0] || ''}${this.player.lastName?.[0] || ''}`.toUpperCase();
  }

  getHeightDisplay(): string {
    if (!this.player) return '—';
    if (this.player.heightInInches) {
      const feet = Math.floor(this.player.heightInInches / 12);
      const inches = this.player.heightInInches % 12;
      return `${feet}'${inches}"`;
    }
    return this.player.height ? String(this.player.height) : '—';
  }

  getBirthplace(): string {
    if (!this.player) return '—';
    const parts = [this.player.birthCity, this.player.birthStateProvince, this.player.birthCountry].filter(Boolean);
    return parts.length ? parts.join(', ') : '—';
  }

  getAge(): string {
    if (!this.player) return '—';
    if (this.player.currentAge) return String(this.player.currentAge);
    if (!this.player.birthDate) return '—';
    const dob = new Date(this.player.birthDate);
    if (isNaN(dob.getTime())) return '—';
    const diff = Date.now() - dob.getTime();
    return String(Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000)));
  }

  formatSeason(season: number): string {
    const s = String(season);
    if (s.length === 8) {
      return `${s.slice(0, 4)}-${s.slice(6, 8)}`;
    }
    return s;
  }

  formatPlusMinus(val: number): string {
    return val > 0 ? `+${val}` : String(val);
  }

  getHeroRatingClass(ovr: number): string {
    if (ovr >= 90) return 'tier-elite';
    if (ovr >= 83) return 'tier-top';
    if (ovr >= 75) return 'tier-solid';
    return 'tier-depth';
  }

  onAttributesSaved(): void {
    if (this.player) {
      this.buildAttributeBars(this.player);
      this.cdr.detectChanges();
    }
  }
}
