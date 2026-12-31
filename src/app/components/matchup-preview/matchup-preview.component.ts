import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { DatabaseService } from '../../services/database.service';
import { FranchiseService, TeamCapSummary } from '../../services/franchise.service';
import { GameService, TeamRatingSummary } from '../../services/game.service';
import {
  Franchise,
  FranchisePlayerStatLine,
  FranchiseTeamStanding,
  FranchiseTeamStatLine,
  Player,
  ScheduledGame,
  SimulatedGame,
  Team
} from '../../models/models';

interface ComparisonMetric {
  label: string;
  awayValue: string;
  homeValue: string;
  awayPct: number;
  homePct: number;
  advantage: 'away' | 'home' | 'even';
}

@Component({
  selector: 'app-matchup-preview',
  templateUrl: './matchup-preview.component.html',
  styleUrls: ['./matchup-preview.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIcon]
})
export class MatchupPreviewComponent implements OnInit {
  franchise?: Franchise;
  game?: ScheduledGame;
  awayTeam?: Team;
  homeTeam?: Team;
  allTeams: Team[] = [];
  allPlayers: Player[] = [];
  allFranchiseGames: SimulatedGame[] = [];

  awayRatings: TeamRatingSummary = { overall: 75, offense: 75, defense: 75, goalie: 75 };
  homeRatings: TeamRatingSummary = { overall: 75, offense: 75, defense: 75, goalie: 75 };
  awayStanding?: FranchiseTeamStanding;
  homeStanding?: FranchiseTeamStanding;
  awayStats?: FranchiseTeamStatLine;
  homeStats?: FranchiseTeamStatLine;
  awayCap?: TeamCapSummary;
  homeCap?: TeamCapSummary;

  awayTopSkaters: { player: Player; stat?: FranchisePlayerStatLine }[] = [];
  homeTopSkaters: { player: Player; stat?: FranchisePlayerStatLine }[] = [];
  awayStarter?: { player: Player; stat?: FranchisePlayerStatLine };
  homeStarter?: { player: Player; stat?: FranchisePlayerStatLine };

  matchupHistory: {
    date: string;
    phase: string;
    homeTriCode: string;
    awayTriCode: string;
    homeGoals: number;
    awayGoals: number;
    winnerTriCode: string;
    tag: string;
  }[] = [];

  comparisonMetrics: ComparisonMetric[] = [];
  awayWinProb = 50;
  homeWinProb = 50;
  keysToGame: string[] = [];
  recentForm: { result: 'W' | 'OTL' | 'L'; label: string }[] = [];

  simming = false;
  playedSim?: SimulatedGame;
  loading = true;

  private cdr = inject(ChangeDetectorRef);

  constructor(
    private route: ActivatedRoute,
    private db: DatabaseService,
    public franchiseService: FranchiseService,
    private gameService: GameService
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(async params => {
      const franchiseId = Number(params['id']);
      const gameId = params['gameId'];
      if (!franchiseId || !gameId) {
        this.loading = false;
        this.cdr.detectChanges();
        return;
      }
      await this.loadData(franchiseId, gameId);
    });
  }

  private async loadData(franchiseId: number, gameId: string): Promise<void> {
    this.loading = true;
    try {
      const [f, teams, players, games] = await Promise.all([
        this.db.getFranchise(franchiseId),
        this.db.getTeams(),
        this.db.getPlayers(),
        this.db.getGames(franchiseId)
      ]);

      this.franchise = f;
      this.allTeams = teams;
      this.allPlayers = players;
      this.allFranchiseGames = games;

      if (!f) return;
      await this.franchiseService.ensureInitialized(f, teams, players);

      this.game = (f.schedule || []).find(g => g.id === gameId);
      if (!this.game) return;

      this.awayTeam = teams.find(t => t.triCode === this.game!.awayTriCode);
      this.homeTeam = teams.find(t => t.triCode === this.game!.homeTriCode);
      if (this.game.simulatedGameId) {
        this.playedSim = games.find(g => g.id === this.game!.simulatedGameId);
      }

      this.buildPreview();
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  private buildPreview(): void {
    if (!this.franchise || !this.game) return;
    const f = this.franchise;
    const awayCode = this.game.awayTriCode;
    const homeCode = this.game.homeTriCode;

    const awayRoster = this.franchiseService.getFranchiseRoster(f, awayCode, this.allPlayers);
    const homeRoster = this.franchiseService.getFranchiseRoster(f, homeCode, this.allPlayers);

    this.awayRatings = this.gameService.computeTeamRatings(awayRoster);
    this.homeRatings = this.gameService.computeTeamRatings(homeRoster);
    this.awayStanding = f.standings?.find(s => s.triCode === awayCode);
    this.homeStanding = f.standings?.find(s => s.triCode === homeCode);
    this.awayStats = f.teamStats?.[awayCode];
    this.homeStats = f.teamStats?.[homeCode];
    this.awayCap = this.franchiseService.getTeamCapSummary(f, awayCode, this.allPlayers);
    this.homeCap = this.franchiseService.getTeamCapSummary(f, homeCode, this.allPlayers);

    // Top skaters & goalies
    const pStats = f.playerStats || {};
    const topSkaters = (roster: Player[]) =>
      roster
        .filter(p => p.positionCode !== 'G')
        .sort((a, b) => {
          const ptsA = pStats[a.id]?.points ?? -1;
          const ptsB = pStats[b.id]?.points ?? -1;
          if (ptsA !== ptsB && (ptsA > 0 || ptsB > 0)) return ptsB - ptsA;
          return (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0);
        })
        .slice(0, 5)
        .map(p => ({ player: p, stat: pStats[p.id] }));

    const starter = (roster: Player[]) => {
      const g = roster
        .filter(p => p.positionCode === 'G')
        .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0))[0];
      return g ? { player: g, stat: pStats[g.id] } : undefined;
    };

    this.awayTopSkaters = topSkaters(awayRoster);
    this.homeTopSkaters = topSkaters(homeRoster);
    this.awayStarter = starter(awayRoster);
    this.homeStarter = starter(homeRoster);

    // Win probability (ratings + slight home ice boost)
    const homeEdge = 2.0;
    const diff = (this.homeRatings.overall + homeEdge) - this.awayRatings.overall;
    const homeProb = Math.round(Math.max(20, Math.min(82, 50 + diff * 3.1)));
    this.homeWinProb = homeProb;
    this.awayWinProb = 100 - homeProb;

    // Team comparison metrics
    const addBar = (label: string, aVal: number, hVal: number, aFmt?: string, hFmt?: string, lowerIsBetter = false): ComparisonMetric => {
      const sum = aVal + hVal;
      const aPct = sum > 0 ? Math.round((aVal / sum) * 100) : 50;
      const hPct = 100 - aPct;
      let advantage: 'away' | 'home' | 'even' = 'even';
      if (Math.abs(aVal - hVal) > 0.001) {
        if (lowerIsBetter) advantage = aVal < hVal ? 'away' : 'home';
        else advantage = aVal > hVal ? 'away' : 'home';
      }
      return {
        label,
        awayValue: aFmt ?? String(aVal),
        homeValue: hFmt ?? String(hVal),
        awayPct: aPct,
        homePct: hPct,
        advantage
      };
    };

    const aGp = Math.max(1, this.awayStanding?.gamesPlayed || 0);
    const hGp = Math.max(1, this.homeStanding?.gamesPlayed || 0);
    const aGfg = (this.awayStanding?.goalsFor || 0) / aGp;
    const hGfg = (this.homeStanding?.goalsFor || 0) / hGp;
    const aGag = (this.awayStanding?.goalsAgainst || 0) / aGp;
    const hGag = (this.homeStanding?.goalsAgainst || 0) / hGp;
    const aSpg = (this.awayStats?.shotsFor || 0) / aGp;
    const hSpg = (this.homeStats?.shotsFor || 0) / hGp;
    const aPpPct = this.awayStats?.powerPlays ? (this.awayStats.powerPlayGoals / this.awayStats.powerPlays) * 100 : 0;
    const hPpPct = this.homeStats?.powerPlays ? (this.homeStats.powerPlayGoals / this.homeStats.powerPlays) * 100 : 0;

    const metrics: ComparisonMetric[] = [
      addBar('Overall Rating', this.awayRatings.overall, this.homeRatings.overall),
      addBar('Offense', this.awayRatings.offense, this.homeRatings.offense),
      addBar('Defense', this.awayRatings.defense, this.homeRatings.defense),
      addBar('Goaltending', this.awayRatings.goalie, this.homeRatings.goalie),
    ];

    if ((this.awayStanding?.gamesPlayed || 0) > 0 || (this.homeStanding?.gamesPlayed || 0) > 0) {
      metrics.push(
        addBar('Points', this.awayStanding?.points || 0, this.homeStanding?.points || 0),
        addBar('Goals / Game', aGfg, hGfg, aGfg.toFixed(2), hGfg.toFixed(2)),
        addBar('Goals Against / Game', aGag, hGag, aGag.toFixed(2), hGag.toFixed(2), true),
        addBar('Shots / Game', aSpg, hSpg, aSpg.toFixed(1), hSpg.toFixed(1)),
        addBar('Power Play %', aPpPct, hPpPct, `${aPpPct.toFixed(1)}%`, `${hPpPct.toFixed(1)}%`)
      );
    }

    metrics.push(
      addBar(
        'Cap Hit',
        this.awayCap?.capHit || 0,
        this.homeCap?.capHit || 0,
        this.franchiseService.formatMoney(this.awayCap?.capHit || 0),
        this.franchiseService.formatMoney(this.homeCap?.capHit || 0)
      )
    );

    this.comparisonMetrics = metrics;

    // Matchup history (from schedule + saved games)
    const history: typeof this.matchupHistory = [];
    const seenSimIds = new Set<number>();

    (f.schedule || [])
      .filter(g => g.played && g.id !== this.game!.id)
      .filter(g =>
        (g.homeTriCode === homeCode && g.awayTriCode === awayCode) ||
        (g.homeTriCode === awayCode && g.awayTriCode === homeCode)
      )
      .forEach(g => {
        if (g.simulatedGameId) seenSimIds.add(g.simulatedGameId);
        history.push({
          date: g.date,
          phase: g.phase === 'preseason' ? 'PRE' : 'REG',
          homeTriCode: g.homeTriCode,
          awayTriCode: g.awayTriCode,
          homeGoals: g.homeGoals ?? 0,
          awayGoals: g.awayGoals ?? 0,
          winnerTriCode: g.winnerTriCode || '',
          tag: g.wentToShootout ? 'SO' : g.wentToOvertime ? 'OT' : 'FINAL'
        });
      });

    this.allFranchiseGames
      .filter(sg => sg.id && !seenSimIds.has(sg.id) && sg.id !== this.game!.simulatedGameId)
      .filter(sg =>
        (sg.homeTeam.triCode === homeCode && sg.awayTeam.triCode === awayCode) ||
        (sg.homeTeam.triCode === awayCode && sg.awayTeam.triCode === homeCode)
      )
      .forEach(sg => {
        history.push({
          date: sg.playedAt.slice(0, 10),
          phase: 'GM',
          homeTriCode: sg.homeTeam.triCode,
          awayTriCode: sg.awayTeam.triCode,
          homeGoals: sg.homeTeam.goals,
          awayGoals: sg.awayTeam.goals,
          winnerTriCode: sg.winnerTriCode,
          tag: sg.wentToShootout ? 'SO' : sg.wentToOvertime ? 'OT' : 'FINAL'
        });
      });

    this.matchupHistory = history.sort((a, b) => b.date.localeCompare(a.date));

    // Recent form (last 5 played games for user's franchise)
    this.recentForm = (f.schedule || [])
      .filter(g => g.played && g.date <= this.game!.date)
      .slice(-5)
      .map(g => {
        const opp = g.homeTriCode === f.teamTriCode ? g.awayTriCode : g.homeTriCode;
        const result: 'W' | 'OTL' | 'L' =
          g.winnerTriCode === f.teamTriCode ? 'W' : g.wentToOvertime || g.wentToShootout ? 'OTL' : 'L';
        return { result, label: opp };
      });

    // Keys to the Game
    const keys: string[] = [];
    if (this.awayRatings.offense - this.homeRatings.defense >= 4) {
      keys.push(`${awayCode}'s offense (${this.awayRatings.offense}) holds a clear edge over ${homeCode}'s blue line (${this.homeRatings.defense}).`);
    } else if (this.homeRatings.offense - this.awayRatings.defense >= 4) {
      keys.push(`${homeCode}'s offense (${this.homeRatings.offense}) should pressure ${awayCode}'s defense (${this.awayRatings.defense}).`);
    }
    const gDiff = Math.abs(this.homeRatings.goalie - this.awayRatings.goalie);
    if (gDiff >= 4) {
      const better = this.homeRatings.goalie > this.awayRatings.goalie ? homeCode : awayCode;
      keys.push(`Advantage in net goes to ${better} (+${gDiff} goalie rating).`);
    } else {
      keys.push('Even goaltending matchup — expect rebounds and net-front battles to decide it.');
    }
    if (this.homeWinProb >= 60) {
      keys.push(`${homeCode} enters as a solid home favorite (${this.homeWinProb}% projected win chance).`);
    } else if (this.awayWinProb >= 55) {
      keys.push(`${awayCode} looks strong enough to steal two points on the road.`);
    } else {
      keys.push('Toss-up matchup — special teams and third-period poise will likely swing the result.');
    }
    this.keysToGame = keys;
  }

  get seriesSummary(): string {
    if (!this.game || !this.matchupHistory.length) return 'First meeting this season';
    const awayWins = this.matchupHistory.filter(h => h.winnerTriCode === this.game!.awayTriCode).length;
    const homeWins = this.matchupHistory.filter(h => h.winnerTriCode === this.game!.homeTriCode).length;
    if (awayWins === homeWins) return `Season series tied ${awayWins}-${homeWins}`;
    return awayWins > homeWins
      ? `${this.game.awayTriCode} leads series ${awayWins}-${homeWins}`
      : `${this.game.homeTriCode} leads series ${homeWins}-${awayWins}`;
  }

  formatDate(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }

  formatRecord(s?: FranchiseTeamStanding): string {
    if (!s) return '0-0-0';
    return `${s.wins}-${s.losses}-${s.otLosses}`;
  }

  savePct(stat?: FranchisePlayerStatLine): string {
    if (!stat || !stat.shotsAgainst) return '—';
    return (stat.saves / stat.shotsAgainst).toFixed(3);
  }

  async simThisGame(): Promise<void> {
    if (!this.franchise || !this.game || this.game.played || this.simming) return;
    this.simming = true;
    try {
      const sim = await this.franchiseService.simScheduledGame(
        this.franchise,
        this.game,
        this.allTeams,
        this.allPlayers
      );
      if (sim) {
        this.playedSim = sim;
      }
      this.allFranchiseGames = await this.db.getGames(this.franchise.id);
      this.buildPreview();
    } finally {
      this.simming = false;
      this.cdr.detectChanges();
    }
  }
}
