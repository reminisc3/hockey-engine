import { Injectable } from '@angular/core';
import {
  ContractClause,
  DraftPickResult,
  DraftProspect,
  Franchise,
  FranchisePlayerStatLine,
  FranchiseRecord,
  FranchiseTeamStanding,
  FranchiseTeamStatLine,
  Player,
  PlayerContract,
  PlayoffBracket,
  PlayoffSeries,
  ScheduledGame,
  SeasonPhase,
  SimulatedGame,
  Team,
  TradeAsset,
  TradeRecord
} from '../models/models';
import { PlayerAttributes } from '../models/player-attributes';
import { GoalieAttributes } from '../models/goalie-attributes';
import { DatabaseService } from './database.service';
import { GameService } from './game.service';

export const DEFAULT_SALARY_CAP = 95_500_000;
export const PRESEASON_GAME_COUNT = 6;
export const REGULAR_SEASON_GAME_COUNT = 84;
export const DRAFT_DAY_1_ISO = '06-25';
export const DRAFT_DAY_2_ISO = '06-26';

export interface DraftDateInfo {
  year: number;
  day1: string; // YYYY-06-25
  day2: string; // YYYY-06-26
  label: string; // June 25–26, YYYY
}

export interface TeamCapSummary {
  capCeiling: number;
  capHit: number;
  capSpace: number;
  signedCount: number;
  expiringCount: number;
}

export interface TradeValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  blockedClausePlayers: { player: Player; contract: PlayerContract; reason: string }[];
  userSentValue: number;
  userReceivedValue: number;
  userSentSalary: number;
  userReceivedSalary: number;
  userCapAfter: number;
  targetCapAfter: number;
}

const FIRST_NAMES = [
  'Liam', 'Noah', 'Oliver', 'Lucas', 'Elias', 'Caleb', 'Mikhail', 'Sami', 'Matvei', 'Connor',
  'Gavin', 'Beckett', 'Artyom', 'Filip', 'Joona', 'Wyatt', 'Owen', 'Mason', 'Carter', 'Nolan',
  'Lukas', 'Ivan', 'Henrik', 'Axel', 'Roman', 'Cole', 'Brady', 'Ethan', 'Jack', 'Quinn',
  'Sebastian', 'Aiden', 'Emil', 'Anton', 'Kaden', 'Leo', 'Tyson', 'Dylan', 'Jakub', 'Rasmus',
  'Xavier', 'Gabe', 'Brody', 'Hudson', 'Theo', 'Niklas', 'Bram', 'Keller', 'Soren', 'Zane'
];

const LAST_NAMES = [
  'Lindholm', 'Kovalenko', 'MacLeod', 'Bouchard', 'Nystrom', 'Petrov', 'Gauthier', 'Bergstrom',
  'Rantanen', 'Morrison', 'Pelletier', 'Makarov', 'Forsberg', 'Kovacs', 'Delaney', 'Vasiliev',
  'Sutter', 'Lavoie', 'Hakanpaa', 'Keller', 'Novak', 'Sokolov', 'Mercier', 'Larsson', 'Benn',
  'Galloway', 'Tkachuk', 'McTavish', 'Heiskanen', 'Zetterberg', 'Demidov', 'Hagens', 'Schaefer',
  'Misa', 'Martone', 'Frondell', 'Desnoyers', 'Eklund', 'Smith', 'Bear', 'Hensler', 'Lakovic',
  'Kuznetsov', 'Nieminen', 'Bystrom', 'Tavares', 'Tremblay', 'Dvorak', 'Olsen', 'Stankoven'
];

const ORIGINS: { nationality: string; country: string; cities: string[] }[] = [
  { nationality: 'CAN', country: 'CAN', cities: ['Toronto', 'Montreal', 'Edmonton', 'Vancouver', 'Calgary', 'Halifax', 'London', 'Saskatoon'] },
  { nationality: 'USA', country: 'USA', cities: ['Boston', 'Minneapolis', 'Detroit', 'Chicago', 'Buffalo', 'Denver', 'Grand Rapids', 'Duluth'] },
  { nationality: 'SWE', country: 'SWE', cities: ['Stockholm', 'Gothenburg', 'Malmo', 'Vaxjo', 'Orebro', 'Linkoping'] },
  { nationality: 'FIN', country: 'FIN', cities: ['Helsinki', 'Tampere', 'Turku', 'Oulu', 'Espoo'] },
  { nationality: 'RUS', country: 'RUS', cities: ['Moscow', 'St. Petersburg', 'Magnitogorsk', 'Ufa', 'Kazan'] },
  { nationality: 'CZE', country: 'CZE', cities: ['Prague', 'Brno', 'Ostrava', 'Plzen'] },
  { nationality: 'SVK', country: 'SVK', cities: ['Bratislava', 'Kosice', 'Trencin'] },
  { nationality: 'CHE', country: 'CHE', cities: ['Zurich', 'Bern', 'Geneva', 'Lugano'] }
];

@Injectable({
  providedIn: 'root'
})
export class FranchiseService {
  constructor(
    private db: DatabaseService,
    private gameService: GameService
  ) {}

  // =========================================================
  // Formatting & Helpers
  // =========================================================
  formatMoney(amount: number): string {
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 1_000_000) {
      return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 1_000) {
      return `${sign}$${Math.round(abs / 1_000)}K`;
    }
    return `${sign}$${abs}`;
  }

  getSeasonStartYear(season: string): number {
    const parsed = parseInt((season || '').slice(0, 4), 10);
    return Number.isFinite(parsed) && parsed > 1900 ? parsed : new Date().getFullYear();
  }

  formatSeasonLabel(season: string): string {
    if (!season || season.length < 8) return season;
    return `${season.slice(0, 4)}-${season.slice(6, 8)}`;
  }

  private emptyRecord(): FranchiseRecord {
    return { wins: 0, losses: 0, otLosses: 0, points: 0, goalsFor: 0, goalsAgainst: 0 };
  }

  private clamp(v: number, min = 50, max = 99): number {
    return Math.max(min, Math.min(max, Math.round(v)));
  }

  private randInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  private pickRandom<T>(items: T[]): T {
    return items[Math.floor(Math.random() * items.length)];
  }

  private shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  private getAllFranchisePlayers(franchise: Franchise, basePlayers: Player[]): Player[] {
    const generated = (franchise.generatedPlayers || []) as Player[];
    const combined = [...basePlayers, ...generated];
    const ageOffsets = franchise.playerAgeOffsets || {};
    return combined.map(p => {
      const offset = ageOffsets[p.id] || 0;
      if (offset === 0) return p;
      return {
        ...p,
        currentAge: (p.currentAge || 24) + offset
      };
    });
  }

  getPlayerTeam(franchise: Franchise, player: Player): string {
    const map = franchise.playerTeamMap || {};
    if (player.id in map) {
      return map[player.id];
    }
    return typeof player.teamId === 'string' ? player.teamId.toUpperCase() : 'FA';
  }

  getFranchiseRoster(franchise: Franchise, teamTriCode: string, basePlayers: Player[]): Player[] {
    const target = teamTriCode.toUpperCase();
    return this.getAllFranchisePlayers(franchise, basePlayers)
      .filter(p => this.getPlayerTeam(franchise, p) === target)
      .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0));
  }

  getFreeAgents(franchise: Franchise, basePlayers: Player[]): Player[] {
    return this.getAllFranchisePlayers(franchise, basePlayers)
      .filter(p => this.getPlayerTeam(franchise, p) === 'FA')
      .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0));
  }

  getPlayerById(franchise: Franchise, playerId: number, basePlayers: Player[]): Player | undefined {
    return this.getAllFranchisePlayers(franchise, basePlayers).find(p => p.id === playerId);
  }

  getPlayerContract(franchise: Franchise, player: Player): PlayerContract {
    const existing = franchise.contracts?.[player.id];
    if (existing) return existing;
    return this.generateDefaultContract(player, franchise.season, []);
  }

  // =========================================================
  // Initialization / Hydration
  // =========================================================
  async ensureInitialized(franchise: Franchise, teams: Team[], basePlayers: Player[]): Promise<boolean> {
    let changed = false;

    if (!franchise.seasonNumber) {
      franchise.seasonNumber = 1;
      changed = true;
    }
    if (!franchise.phase) {
      franchise.phase = (franchise.gamesPlayed || 0) > 0 ? 'regular' : 'preseason';
      changed = true;
    }
    if (!franchise.salaryCap) {
      franchise.salaryCap = DEFAULT_SALARY_CAP;
      changed = true;
    }
    if (!franchise.tradeDifficulty) {
      franchise.tradeDifficulty = 'normal';
      changed = true;
    }
    if (!franchise.simScoring) {
      franchise.simScoring = 'normal';
      changed = true;
    }
    if (franchise.injuriesEnabled === undefined) {
      franchise.injuriesEnabled = true;
      changed = true;
    }
    if (franchise.autoSignFreeAgents === undefined) {
      franchise.autoSignFreeAgents = true;
      changed = true;
    }
    if (!franchise.scheduleViewMode) {
      franchise.scheduleViewMode = 'board';
      changed = true;
    }
    if (!franchise.preseasonRecord) {
      franchise.preseasonRecord = this.emptyRecord();
      changed = true;
    }
    if (!franchise.stanleyCupHistory) {
      franchise.stanleyCupHistory = [];
      changed = true;
    }
    if (!franchise.playerTeamMap) {
      franchise.playerTeamMap = {};
      basePlayers.forEach(p => {
        if (typeof p.teamId === 'string') {
          franchise.playerTeamMap![p.id] = p.teamId.toUpperCase();
        }
      });
      changed = true;
    }
    if (!franchise.generatedPlayers) {
      franchise.generatedPlayers = [];
      changed = true;
    }
    if (!franchise.contracts || Object.keys(franchise.contracts).length === 0) {
      franchise.contracts = {};
      const teamCodes = teams.map(t => t.triCode);
      basePlayers.forEach(p => {
        franchise.contracts![p.id] = this.generateDefaultContract(p, franchise.season, teamCodes);
      });
      changed = true;
    }
    if (!franchise.standings || franchise.standings.length === 0) {
      franchise.standings = this.createInitialStandings(teams);
      changed = true;
    }
    if (!franchise.teamStats || Object.keys(franchise.teamStats).length === 0) {
      franchise.teamStats = this.createInitialTeamStats(teams);
      changed = true;
    }
    if (!franchise.playerStats) {
      franchise.playerStats = {};
      changed = true;
    }
    if (!franchise.careerStats) {
      franchise.careerStats = {};
      changed = true;
    }
    if (!franchise.schedule || franchise.schedule.length === 0) {
      const startYear = this.getSeasonStartYear(franchise.season);
      franchise.schedule = this.generateSchedule(franchise.teamTriCode, teams, startYear);
      changed = true;
    }
    if (!franchise.tradeHistory) {
      franchise.tradeHistory = [];
      changed = true;
    }
    if (!franchise.draftRounds) {
      franchise.draftRounds = 3;
      changed = true;
    }
    if (!franchise.draftLog) {
      franchise.draftLog = [];
      changed = true;
    }
    if (!franchise.draftClass || franchise.draftClass.length === 0) {
      franchise.draftClass = this.generateDraftClass(
        this.getSeasonStartYear(franchise.season) + 1,
        franchise.draftRounds || 3,
        this.getNextGeneratedPlayerId(franchise)
      );
      franchise.draftPickIndex = 0;
      franchise.draftCompleted = false;
      changed = true;
    }
    if (!franchise.draftOrder || franchise.draftOrder.length === 0) {
      franchise.draftOrder = this.computeDraftOrder(franchise.standings, teams);
      changed = true;
    }

    if (changed && franchise.id) {
      await this.db.updateFranchise(franchise);
    }
    return changed;
  }

  private createInitialStandings(teams: Team[]): FranchiseTeamStanding[] {
    return teams.map(t => ({
      triCode: t.triCode,
      teamId: t.id,
      fullName: t.fullName,
      conference: t.conference?.name || this.inferConference(t.triCode),
      division: t.division?.name || this.inferDivision(t.triCode),
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      otLosses: 0,
      points: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0
    }));
  }

  private createInitialTeamStats(teams: Team[]): Record<string, FranchiseTeamStatLine> {
    const map: Record<string, FranchiseTeamStatLine> = {};
    teams.forEach(t => {
      map[t.triCode] = {
        triCode: t.triCode,
        fullName: t.fullName,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        otLosses: 0,
        points: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        shotsFor: 0,
        shotsAgainst: 0,
        hits: 0,
        blocks: 0,
        powerPlays: 0,
        powerPlayGoals: 0,
        penaltyMinutes: 0,
        faceoffsWon: 0,
        faceoffsTotal: 0
      };
    });
    return map;
  }

  private inferDivision(triCode: string): string {
    const map: Record<string, string> = {
      BOS: 'Atlantic', BUF: 'Atlantic', DET: 'Atlantic', FLA: 'Atlantic',
      MTL: 'Atlantic', OTT: 'Atlantic', TBL: 'Atlantic', TOR: 'Atlantic',
      CAR: 'Metropolitan', CBJ: 'Metropolitan', NJD: 'Metropolitan', NYI: 'Metropolitan',
      NYR: 'Metropolitan', PHI: 'Metropolitan', PIT: 'Metropolitan', WSH: 'Metropolitan',
      CHI: 'Central', COL: 'Central', DAL: 'Central', MIN: 'Central',
      NSH: 'Central', STL: 'Central', UTA: 'Central', WPG: 'Central',
      ANA: 'Pacific', CGY: 'Pacific', EDM: 'Pacific', LAK: 'Pacific',
      SJS: 'Pacific', SEA: 'Pacific', VAN: 'Pacific', VGK: 'Pacific'
    };
    return map[triCode] || 'Atlantic';
  }

  private inferConference(triCode: string): string {
    const div = this.inferDivision(triCode);
    return div === 'Atlantic' || div === 'Metropolitan' ? 'Eastern' : 'Western';
  }

  // =========================================================
  // Contract Generation & Management
  // =========================================================
  suggestedContract(player: Player): { salary: number; years: number; clause: ContractClause } {
    const ovr = player.attributes?.overall ?? 75;
    const age = player.currentAge || 24;

    if (player.rookie && age <= 21) {
      return { salary: 950_000, years: 3, clause: 'NONE' };
    }

    let salary: number;
    if (ovr >= 93) salary = 12_500_000;
    else if (ovr >= 90) salary = 10_500_000;
    else if (ovr >= 87) salary = 8_750_000;
    else if (ovr >= 84) salary = 6_750_000;
    else if (ovr >= 81) salary = 4_850_000;
    else if (ovr >= 78) salary = 3_150_000;
    else if (ovr >= 74) salary = 1_850_000;
    else salary = 950_000;

    // Age adjustment
    if (age >= 33) salary = Math.round(salary * 0.8);
    else if (age <= 23 && ovr >= 82) salary = Math.round(salary * 0.92);

    // Round to nearest $50k
    salary = Math.max(775_000, Math.round(salary / 50_000) * 50_000);

    let years = 4;
    if (age >= 34) years = 1;
    else if (age >= 31) years = 2;
    else if (ovr >= 87) years = 7;
    else if (ovr >= 83) years = 5;
    else if (ovr >= 78) years = 3;
    else years = 2;

    let clause: ContractClause = 'NONE';
    if (ovr >= 88 && age >= 26) clause = 'NMC';
    else if (ovr >= 84 && age >= 27) clause = 'NTC';
    else if (ovr >= 81 && age >= 27) clause = 'M-NTC';

    return { salary, years, clause };
  }

  generateDefaultContract(player: Player, season: string, allTeamCodes: string[]): PlayerContract {
    const ovr = player.attributes?.overall ?? 75;
    const age = player.currentAge || 24;
    const seed = ((player.id || 1) * 9301 + 49297) % 233280;
    const r = seed / 233280;

    if (player.rookie && age <= 21) {
      return {
        playerId: player.id,
        salary: 950_000,
        yearsRemaining: this.randInt(1, 3),
        totalYears: 3,
        clause: 'NONE',
        status: 'elc',
        signedSeason: season
      };
    }

    const base = this.suggestedContract(player);
    const jitter = 0.88 + r * 0.24;
    const salary = Math.max(775_000, Math.round((base.salary * jitter) / 25_000) * 25_000);
    const totalYears = Math.max(1, Math.min(8, base.years));
    const yearsRemaining = Math.max(1, Math.ceil(totalYears * (0.35 + r * 0.65)));

    let clause: ContractClause = 'NONE';
    let modifiedNtcTeams: number | undefined;
    let modifiedNtcList: string[] | undefined;

    if (ovr >= 88 && age >= 26 && r > 0.25) {
      clause = 'NMC';
    } else if (ovr >= 84 && age >= 26 && r > 0.35) {
      clause = 'NTC';
    } else if (ovr >= 80 && age >= 26 && r > 0.45) {
      clause = 'M-NTC';
      modifiedNtcTeams = 10;
      const otherTeams = allTeamCodes.filter(c => c !== player.teamId);
      modifiedNtcList = this.shuffle(otherTeams).slice(0, Math.min(10, otherTeams.length));
    }

    return {
      playerId: player.id,
      salary,
      yearsRemaining,
      totalYears,
      clause,
      modifiedNtcTeams,
      modifiedNtcList,
      clauseWaived: false,
      status: 'signed',
      signedSeason: season
    };
  }

  getTeamCapSummary(franchise: Franchise, teamTriCode: string, basePlayers: Player[]): TeamCapSummary {
    const capCeiling = franchise.salaryCap || DEFAULT_SALARY_CAP;
    const roster = this.getFranchiseRoster(franchise, teamTriCode, basePlayers);
    let capHit = 0;
    let signedCount = 0;
    let expiringCount = 0;

    roster.forEach(p => {
      const c = this.getPlayerContract(franchise, p);
      capHit += c.salary || 0;
      signedCount += 1;
      if (c.yearsRemaining <= 1) expiringCount += 1;
    });

    return {
      capCeiling,
      capHit,
      capSpace: capCeiling - capHit,
      signedCount,
      expiringCount
    };
  }

  async updateContract(
    franchise: Franchise,
    playerId: number,
    updates: {
      salary: number;
      yearsRemaining: number;
      clause: ContractClause;
      modifiedNtcList?: string[];
      clauseWaived?: boolean;
    }
  ): Promise<void> {
    if (!franchise.contracts) franchise.contracts = {};
    const existing = franchise.contracts[playerId];
    const cleanYears = Math.max(1, Math.min(8, Math.round(updates.yearsRemaining)));
    const cleanSalary = Math.max(775_000, Math.round(updates.salary / 25_000) * 25_000);

    franchise.contracts[playerId] = {
      playerId,
      salary: cleanSalary,
      yearsRemaining: cleanYears,
      totalYears: Math.max(existing?.totalYears ?? cleanYears, cleanYears),
      clause: updates.clause,
      modifiedNtcTeams: updates.clause === 'M-NTC' ? (updates.modifiedNtcList?.length || 10) : undefined,
      modifiedNtcList: updates.clause === 'M-NTC' ? (updates.modifiedNtcList || []) : undefined,
      clauseWaived: updates.clause === 'NONE' ? false : (updates.clauseWaived ?? false),
      status: existing?.status === 'elc' && cleanSalary <= 975_000 ? 'elc' : 'signed',
      signedSeason: franchise.season
    };

    await this.db.updateFranchise(franchise);
  }

  async releasePlayerToFreeAgency(franchise: Franchise, playerId: number): Promise<void> {
    if (!franchise.playerTeamMap) franchise.playerTeamMap = {};
    if (!franchise.contracts) franchise.contracts = {};
    franchise.playerTeamMap[playerId] = 'FA';
    const existing = franchise.contracts[playerId];
    franchise.contracts[playerId] = {
      ...(existing || {
        playerId,
        salary: 950_000,
        totalYears: 1,
        signedSeason: franchise.season
      }),
      yearsRemaining: 0,
      clause: 'NONE',
      clauseWaived: false,
      modifiedNtcList: [],
      status: 'ufa'
    };
    await this.db.updateFranchise(franchise);
  }

  async requestClauseWaive(
    franchise: Franchise,
    player: Player
  ): Promise<{ waived: boolean; message: string }> {
    const contract = this.getPlayerContract(franchise, player);
    if (contract.clause === 'NONE' || contract.clauseWaived) {
      return { waived: true, message: `${player.fullName} has no active trade restriction.` };
    }

    // Deterministic-feeling chance based on team standing / player age / morale
    const myStanding = franchise.standings?.find(s => s.triCode === franchise.teamTriCode);
    const losing = myStanding && myStanding.gamesPlayed >= 10 && myStanding.points / myStanding.gamesPlayed < 0.95;
    const baseChance = contract.clause === 'NMC' ? 0.55 : contract.clause === 'NTC' ? 0.65 : 0.78;
    const acceptChance = losing ? baseChance + 0.2 : baseChance;
    const waived = Math.random() < acceptChance;

    if (waived) {
      contract.clauseWaived = true;
      franchise.contracts![player.id] = contract;
      await this.db.updateFranchise(franchise);
      return {
        waived: true,
        message: `${player.fullName} agreed to waive their ${contract.clause} for a trade.`
      };
    }

    return {
      waived: false,
      message: `${player.fullName} declined to waive their ${contract.clause}. You can edit their clause in Roster & Contracts.`
    };
  }

  // =========================================================
  // Dynamic Schedule Generation (6 Preseason + 84 Regular)
  // =========================================================
  generateSchedule(userTriCode: string, teams: Team[], startYear: number): ScheduledGame[] {
    const opponents = teams.filter(t => t.triCode !== userTriCode);
    if (!opponents.length) return [];

    const userDiv = this.inferDivision(userTriCode);
    const userConf = this.inferConference(userTriCode);
    const divOpps = opponents.filter(t => (t.division?.name || this.inferDivision(t.triCode)) === userDiv);
    const confOpps = opponents.filter(t => {
      const div = t.division?.name || this.inferDivision(t.triCode);
      const conf = t.conference?.name || this.inferConference(t.triCode);
      return conf === userConf && div !== userDiv;
    });
    const outConfOpps = opponents.filter(t => (t.conference?.name || this.inferConference(t.triCode)) !== userConf);

    const schedule: ScheduledGame[] = [];

    // 1. Preseason: 6 games in late September
    const preOpps = this.shuffle(divOpps.length >= 3 ? [...divOpps, ...confOpps] : opponents).slice(0, PRESEASON_GAME_COUNT);
    const preStart = new Date(Date.UTC(startYear, 8, 20)); // Sep 20
    const preDayGaps = [0, 2, 4, 6, 8, 10];
    preOpps.forEach((opp, idx) => {
      const d = new Date(preStart);
      d.setUTCDate(d.getUTCDate() + preDayGaps[idx]);
      const isHome = idx % 2 === 0;
      schedule.push({
        id: `pre-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
        date: d.toISOString().slice(0, 10),
        gameNumber: idx + 1,
        phase: 'preseason',
        homeTriCode: isHome ? userTriCode : opp.triCode,
        awayTriCode: isHome ? opp.triCode : userTriCode,
        played: false
      });
    });

    // 2. Regular Season: 84 balanced games (42 home, 42 away)
    const matchupPool: { opp: Team; isHome: boolean }[] = [];
    const addBalanced = (oppList: Team[], gamesEach: number) => {
      oppList.forEach(opp => {
        for (let i = 0; i < gamesEach; i++) {
          matchupPool.push({ opp, isHome: i % 2 === 0 });
        }
      });
    };

    // NHL-style 84-game balance: 4x vs division (28), 3x vs other conference teams (24), 2x vs out-of-conference (32) = 84
    if (divOpps.length === 7 && confOpps.length === 8 && outConfOpps.length === 16) {
      addBalanced(divOpps, 4);
      addBalanced(confOpps, 3);
      addBalanced(outConfOpps, 2);
    } else {
      // Fallback for non-standard team counts: distribute evenly to exactly 84
      const shuffledOpps = this.shuffle(opponents);
      for (let i = 0; i < REGULAR_SEASON_GAME_COUNT; i++) {
        const opp = shuffledOpps[i % shuffledOpps.length];
        matchupPool.push({ opp, isHome: i % 2 === 0 });
      }
    }

    // Trim or pad to exactly 84
    const finalMatchups = this.shuffle(matchupPool).slice(0, REGULAR_SEASON_GAME_COUNT);
    while (finalMatchups.length < REGULAR_SEASON_GAME_COUNT) {
      const opp = this.pickRandom(opponents);
      finalMatchups.push({ opp, isHome: finalMatchups.length % 2 === 0 });
    }

    // Generate 84 well-spaced dates from Oct 7 to mid-April (~190 days)
    const regStart = new Date(Date.UTC(startYear, 9, 7)); // Oct 7
    const regDates: string[] = [];
    const cursor = new Date(regStart);
    while (regDates.length < REGULAR_SEASON_GAME_COUNT) {
      regDates.push(cursor.toISOString().slice(0, 10));
      // Alternate 2 and 3 day gaps for realistic ~3 games/week cadence with occasional back-to-back
      const roll = Math.random();
      const gap = roll < 0.14 ? 1 : roll < 0.72 ? 2 : 3;
      cursor.setUTCDate(cursor.getUTCDate() + gap);
    }

    // Balance home/away exactly 42/42
    let homeCount = finalMatchups.filter(m => m.isHome).length;
    for (let i = 0; i < finalMatchups.length && homeCount !== 42; i++) {
      if (homeCount > 42 && finalMatchups[i].isHome) {
        finalMatchups[i].isHome = false;
        homeCount--;
      } else if (homeCount < 42 && !finalMatchups[i].isHome) {
        finalMatchups[i].isHome = true;
        homeCount++;
      }
    }

    finalMatchups.forEach((m, idx) => {
      schedule.push({
        id: `reg-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
        date: regDates[idx],
        gameNumber: idx + 1,
        phase: 'regular',
        homeTriCode: m.isHome ? userTriCode : m.opp.triCode,
        awayTriCode: m.isHome ? m.opp.triCode : userTriCode,
        played: false
      });
    });

    return schedule;
  }

  async regenerateSchedule(franchise: Franchise, teams: Team[], keepPlayed = true): Promise<void> {
    const startYear = this.getSeasonStartYear(franchise.season);
    const fresh = this.generateSchedule(franchise.teamTriCode, teams, startYear);

    if (!keepPlayed || !franchise.schedule?.length) {
      franchise.schedule = fresh;
      if (!keepPlayed) {
        franchise.record = this.emptyRecord();
        franchise.preseasonRecord = this.emptyRecord();
        franchise.gamesPlayed = 0;
        franchise.phase = 'preseason';
      }
    } else {
      const playedPre = franchise.schedule.filter(g => g.played && g.phase === 'preseason');
      const playedReg = franchise.schedule.filter(g => g.played && g.phase === 'regular');
      const remainingPre = fresh.filter(g => g.phase === 'preseason').slice(playedPre.length);
      const remainingReg = fresh.filter(g => g.phase === 'regular').slice(playedReg.length);

      franchise.schedule = [...playedPre, ...remainingPre, ...playedReg, ...remainingReg]
        .filter((v, i, a) => a.findIndex(x => x.id === v.id) === i)
        .sort((a, b) => a.date.localeCompare(b.date));
    }

    await this.db.updateFranchise(franchise);
  }

  // =========================================================
  // Game Simulation & Standings Updates
  // =========================================================
  private ensureStanding(franchise: Franchise, team: Team): FranchiseTeamStanding {
    if (!franchise.standings) franchise.standings = [];
    let s = franchise.standings.find(x => x.triCode === team.triCode);
    if (!s) {
      s = {
        triCode: team.triCode,
        teamId: team.id,
        fullName: team.fullName,
        conference: team.conference?.name || this.inferConference(team.triCode),
        division: team.division?.name || this.inferDivision(team.triCode),
        gamesPlayed: 0, wins: 0, losses: 0, otLosses: 0, points: 0,
        goalsFor: 0, goalsAgainst: 0, goalDiff: 0
      };
      franchise.standings.push(s);
    }
    return s;
  }

  private ensureTeamStat(franchise: Franchise, team: Team): FranchiseTeamStatLine {
    if (!franchise.teamStats) franchise.teamStats = {};
    if (!franchise.teamStats[team.triCode]) {
      franchise.teamStats[team.triCode] = {
        triCode: team.triCode, fullName: team.fullName,
        gamesPlayed: 0, wins: 0, losses: 0, otLosses: 0, points: 0,
        goalsFor: 0, goalsAgainst: 0, shotsFor: 0, shotsAgainst: 0,
        hits: 0, blocks: 0, powerPlays: 0, powerPlayGoals: 0,
        penaltyMinutes: 0, faceoffsWon: 0, faceoffsTotal: 0
      };
    }
    return franchise.teamStats[team.triCode];
  }

  private accumulateBoxScores(
    targetMap: Record<number, FranchisePlayerStatLine>,
    game: SimulatedGame
  ): void {
    const allBox = [...game.homePlayers, ...game.awayPlayers];
    allBox.forEach(b => {
      const isGoalie = b.positionCode === 'G';
      if (isGoalie && !(b.shotsAgainst && b.shotsAgainst > 0)) return;

      let row = targetMap[b.playerId];
      if (!row) {
        row = {
          playerId: b.playerId,
          fullName: b.fullName,
          positionCode: b.positionCode,
          teamTriCode: b.teamTriCode,
          isGoalie,
          gamesPlayed: 0,
          goals: 0, assists: 0, points: 0, shots: 0, hits: 0,
          blocks: 0, pim: 0, plusMinus: 0, faceoffsWon: 0, faceoffsTaken: 0,
          wins: 0, losses: 0, otLosses: 0, saves: 0, shotsAgainst: 0,
          goalsAgainst: 0, shutouts: 0
        };
        targetMap[b.playerId] = row;
      }

      row.teamTriCode = b.teamTriCode;
      row.gamesPlayed += 1;
      row.goals += b.goals;
      row.assists += b.assists;
      row.points += b.points;
      row.shots += b.shots;
      row.hits += b.hits;
      row.blocks += b.blocks;
      row.pim += b.pim;
      row.plusMinus += b.plusMinus;
      row.faceoffsWon += b.faceoffsWon;
      row.faceoffsTaken += b.faceoffsTaken;

      if (isGoalie) {
        const won = game.winnerTriCode === b.teamTriCode;
        const otl = !won && (game.wentToOvertime || game.wentToShootout);
        if (won) row.wins += 1;
        else if (otl) row.otLosses += 1;
        else row.losses += 1;
        row.saves += b.saves ?? 0;
        row.shotsAgainst += b.shotsAgainst ?? 0;
        row.goalsAgainst += b.goalsAgainst ?? 0;
        if (won && (b.goalsAgainst ?? 0) === 0) row.shutouts += 1;
      }
    });
  }

  private applyRegularGameToStandings(
    franchise: Franchise,
    homeTeam: Team,
    awayTeam: Team,
    game: SimulatedGame
  ): void {
    const applyOne = (team: Team, gf: number, ga: number, sf: number, sa: number, box: SimulatedGame['homeTeam'], won: boolean, otl: boolean) => {
      const st = this.ensureStanding(franchise, team);
      st.gamesPlayed += 1;
      st.goalsFor += gf;
      st.goalsAgainst += ga;
      if (won) { st.wins += 1; st.points += 2; }
      else if (otl) { st.otLosses += 1; st.points += 1; }
      else { st.losses += 1; }
      st.goalDiff = st.goalsFor - st.goalsAgainst;

      const ts = this.ensureTeamStat(franchise, team);
      ts.gamesPlayed += 1;
      ts.goalsFor += gf;
      ts.goalsAgainst += ga;
      ts.shotsFor += sf;
      ts.shotsAgainst += sa;
      ts.hits += box.hits;
      ts.blocks += box.blocks;
      ts.powerPlays += box.powerPlays;
      ts.powerPlayGoals += box.powerPlayGoals;
      ts.penaltyMinutes += box.penaltyMinutes;
      ts.faceoffsWon += box.faceoffsWon;
      ts.faceoffsTotal += box.faceoffsTotal;
      if (won) { ts.wins += 1; ts.points += 2; }
      else if (otl) { ts.otLosses += 1; ts.points += 1; }
      else { ts.losses += 1; }
    };

    const homeWon = game.winnerTriCode === homeTeam.triCode;
    const isOT = game.wentToOvertime || game.wentToShootout;
    applyOne(homeTeam, game.homeTeam.goals, game.awayTeam.goals, game.homeTeam.shots, game.awayTeam.shots, game.homeTeam, homeWon, !homeWon && isOT);
    applyOne(awayTeam, game.awayTeam.goals, game.homeTeam.goals, game.awayTeam.shots, game.homeTeam.shots, game.awayTeam, !homeWon, homeWon && isOT);
  }

  private simLeaguePaceGame(franchise: Franchise, userTriCode: string, teams: Team[], basePlayers: Player[]): void {
    const others = teams.filter(t => t.triCode !== userTriCode);
    if (others.length < 2) return;
    const userGp = franchise.gamesPlayed || 0;

    // Pair teams that are behind userGp to keep standings realistic & synced
    const behind = this.shuffle(
      others.filter(t => (this.ensureStanding(franchise, t).gamesPlayed) < userGp)
    );

    for (let i = 0; i + 1 < behind.length; i += 2) {
      const home = behind[i];
      const away = behind[i + 1];
      const hSt = this.ensureStanding(franchise, home);
      const aSt = this.ensureStanding(franchise, away);
      const hRoster = this.getFranchiseRoster(franchise, home.triCode, basePlayers);
      const aRoster = this.getFranchiseRoster(franchise, away.triCode, basePlayers);
      const hOvr = this.gameService.computeTeamRatings(hRoster).overall;
      const aOvr = this.gameService.computeTeamRatings(aRoster).overall;

      // Fast probabilistic league sim for CPU vs CPU pace
      const scoreMult = franchise.simScoring === 'low' ? 0.85 : franchise.simScoring === 'high' ? 1.18 : 1.0;
      const hExp = (2.95 + (hOvr - aOvr) * 0.055 + 0.12) * scoreMult;
      const aExp = (2.95 + (aOvr - hOvr) * 0.055) * scoreMult;
      const hGoals = Math.max(0, Math.round(hExp + (Math.random() - 0.5) * 4.2));
      const aGoals = Math.max(0, Math.round(aExp + (Math.random() - 0.5) * 4.2));

      let wentOT = false;
      let finalH = hGoals;
      let finalA = aGoals;
      if (finalH === finalA) {
        wentOT = true;
        if (Math.random() < (hOvr + 2) / (hOvr + aOvr + 2)) finalH += 1;
        else finalA += 1;
      }

      const hWon = finalH > finalA;
      hSt.gamesPlayed += 1; hSt.goalsFor += finalH; hSt.goalsAgainst += finalA;
      aSt.gamesPlayed += 1; aSt.goalsFor += finalA; aSt.goalsAgainst += finalH;
      if (hWon) { hSt.wins += 1; hSt.points += 2; if (wentOT) { aSt.otLosses += 1; aSt.points += 1; } else aSt.losses += 1; }
      else { aSt.wins += 1; aSt.points += 2; if (wentOT) { hSt.otLosses += 1; hSt.points += 1; } else hSt.losses += 1; }
      hSt.goalDiff = hSt.goalsFor - hSt.goalsAgainst;
      aSt.goalDiff = aSt.goalsFor - aSt.goalsAgainst;

      // Mirror basic totals to teamStats
      const hTs = this.ensureTeamStat(franchise, home);
      const aTs = this.ensureTeamStat(franchise, away);
      hTs.gamesPlayed += 1; hTs.goalsFor += finalH; hTs.goalsAgainst += finalA;
      aTs.gamesPlayed += 1; aTs.goalsFor += finalA; aTs.goalsAgainst += finalH;
      hTs.shotsFor += this.randInt(23, 38); hTs.shotsAgainst += this.randInt(23, 38);
      aTs.shotsFor += this.randInt(23, 38); aTs.shotsAgainst += this.randInt(23, 38);
      hTs.hits += this.randInt(14, 30); aTs.hits += this.randInt(14, 30);
      hTs.blocks += this.randInt(10, 22); aTs.blocks += this.randInt(10, 22);
      hTs.penaltyMinutes += this.randInt(4, 14); aTs.penaltyMinutes += this.randInt(4, 14);
      hTs.powerPlays += this.randInt(2, 5); aTs.powerPlays += this.randInt(2, 5);
      hTs.powerPlayGoals += Math.random() < 0.45 ? 1 : 0; aTs.powerPlayGoals += Math.random() < 0.45 ? 1 : 0;
      if (hWon) { hTs.wins += 1; hTs.points += 2; if (wentOT) { aTs.otLosses += 1; aTs.points += 1; } else aTs.losses += 1; }
      else { aTs.wins += 1; aTs.points += 2; if (wentOT) { hTs.otLosses += 1; hTs.points += 1; } else hTs.losses += 1; }
    }
  }

  async simScheduledGame(
    franchise: Franchise,
    schedGame: ScheduledGame,
    teams: Team[],
    basePlayers: Player[],
    persist = true
  ): Promise<SimulatedGame | null> {
    if (schedGame.played) return null;
    const homeTeam = teams.find(t => t.triCode === schedGame.homeTriCode);
    const awayTeam = teams.find(t => t.triCode === schedGame.awayTriCode);
    if (!homeTeam || !awayTeam) return null;

    const homeRoster = this.getFranchiseRoster(franchise, homeTeam.triCode, basePlayers);
    const awayRoster = this.getFranchiseRoster(franchise, awayTeam.triCode, basePlayers);

    const sim = this.gameService.simulateWithRosters(
      homeTeam,
      homeRoster,
      awayTeam,
      awayRoster,
      franchise.id,
      franchise.simScoring || 'normal'
    );
    const savedId = await this.db.saveGame(sim, true);
    sim.id = savedId;

    schedGame.played = true;
    schedGame.simulatedGameId = savedId;
    schedGame.homeGoals = sim.homeTeam.goals;
    schedGame.awayGoals = sim.awayTeam.goals;
    schedGame.winnerTriCode = sim.winnerTriCode;
    schedGame.wentToOvertime = sim.wentToOvertime;
    schedGame.wentToShootout = sim.wentToShootout;

    const isHome = homeTeam.triCode === franchise.teamTriCode;
    const gf = isHome ? sim.homeTeam.goals : sim.awayTeam.goals;
    const ga = isHome ? sim.awayTeam.goals : sim.homeTeam.goals;
    const won = sim.winnerTriCode === franchise.teamTriCode;
    const otl = !won && (sim.wentToOvertime || sim.wentToShootout);

    if (schedGame.phase === 'preseason') {
      if (!franchise.preseasonRecord) franchise.preseasonRecord = this.emptyRecord();
      franchise.preseasonRecord.goalsFor += gf;
      franchise.preseasonRecord.goalsAgainst += ga;
      if (won) { franchise.preseasonRecord.wins += 1; franchise.preseasonRecord.points += 2; }
      else if (otl) { franchise.preseasonRecord.otLosses += 1; franchise.preseasonRecord.points += 1; }
      else franchise.preseasonRecord.losses += 1;

      const remainingPre = (franchise.schedule || []).some(g => g.phase === 'preseason' && !g.played);
      if (!remainingPre && franchise.phase === 'preseason') {
        franchise.phase = 'regular';
      }
    } else {
      franchise.gamesPlayed += 1;
      franchise.record.goalsFor += gf;
      franchise.record.goalsAgainst += ga;
      if (won) { franchise.record.wins += 1; franchise.record.points += 2; }
      else if (otl) { franchise.record.otLosses += 1; franchise.record.points += 1; }
      else franchise.record.losses += 1;

      this.applyRegularGameToStandings(franchise, homeTeam, awayTeam, sim);
      if (!franchise.playerStats) franchise.playerStats = {};
      if (!franchise.careerStats) franchise.careerStats = {};
      this.accumulateBoxScores(franchise.playerStats, sim);
      this.accumulateBoxScores(franchise.careerStats, sim);
      this.simLeaguePaceGame(franchise, franchise.teamTriCode, teams, basePlayers);

      const remainingReg = (franchise.schedule || []).some(g => g.phase === 'regular' && !g.played);
      if (!remainingReg) {
        this.startPlayoffsInMemory(franchise, teams);
      } else {
        franchise.phase = 'regular';
      }
    }

    if (persist) {
      await this.db.updateFranchise(franchise);
    }
    return sim;
  }

  async simNextGames(franchise: Franchise, count: number, teams: Team[], basePlayers: Player[]): Promise<number> {
    const upcoming = (franchise.schedule || []).filter(g => !g.played).slice(0, count);
    let simulated = 0;
    for (const g of upcoming) {
      await this.simScheduledGame(franchise, g, teams, basePlayers, false);
      simulated++;
    }
    if (simulated > 0) {
      await this.db.updateFranchise(franchise);
    }
    return simulated;
  }

  async simCurrentPhase(franchise: Franchise, teams: Team[], basePlayers: Player[]): Promise<number> {
    if (franchise.phase === 'preseason') {
      const preGames = (franchise.schedule || []).filter(g => g.phase === 'preseason' && !g.played);
      for (const g of preGames) {
        await this.simScheduledGame(franchise, g, teams, basePlayers, false);
      }
      franchise.phase = 'regular';
      await this.db.updateFranchise(franchise);
      return preGames.length;
    }

    if (franchise.phase === 'regular') {
      const regGames = (franchise.schedule || []).filter(g => g.phase === 'regular' && !g.played);
      for (const g of regGames) {
        await this.simScheduledGame(franchise, g, teams, basePlayers, false);
      }
      this.startPlayoffsInMemory(franchise, teams);
      await this.db.updateFranchise(franchise);
      return regGames.length;
    }

    return 0;
  }

  async simRestOfPlayoffs(franchise: Franchise, teams: Team[], basePlayers: Player[]): Promise<void> {
    if (!franchise.playoffs) {
      this.startPlayoffsInMemory(franchise, teams);
    }
    let guard = 0;
    while (franchise.playoffs && !franchise.playoffs.championTriCode && guard < 10) {
      await this.simPlayoffRound(franchise, teams, basePlayers);
      guard++;
    }
  }

  async advanceToPhase(
    franchise: Franchise,
    targetPhase: SeasonPhase,
    teams: Team[],
    basePlayers: Player[]
  ): Promise<{ simulatedGames: number }> {
    const order: SeasonPhase[] = ['preseason', 'regular', 'playoffs', 'offseason'];
    const currentIdx = order.indexOf(franchise.phase || 'regular');
    const targetIdx = order.indexOf(targetPhase);
    let simulatedGames = 0;

    if (targetIdx <= currentIdx) {
      return { simulatedGames: 0 };
    }

    // Step 1: Finish preseason if advancing past it
    if ((franchise.phase || 'preseason') === 'preseason' && targetIdx >= order.indexOf('regular')) {
      const preGames = (franchise.schedule || []).filter(g => g.phase === 'preseason' && !g.played);
      for (const g of preGames) {
        await this.simScheduledGame(franchise, g, teams, basePlayers, false);
        simulatedGames++;
      }
      franchise.phase = 'regular';
    }

    // Step 2: Finish regular season if advancing past it
    if (franchise.phase === 'regular' && targetIdx >= order.indexOf('playoffs')) {
      const regGames = (franchise.schedule || []).filter(g => g.phase === 'regular' && !g.played);
      for (const g of regGames) {
        await this.simScheduledGame(franchise, g, teams, basePlayers, false);
        simulatedGames++;
      }
      this.startPlayoffsInMemory(franchise, teams);
    }

    // Step 3: Finish playoffs & enter offseason if advancing to offseason
    if (franchise.phase === 'playoffs' && targetPhase === 'offseason') {
      await this.simRestOfPlayoffs(franchise, teams, basePlayers);
      await this.startOffseason(franchise, teams, basePlayers);
      return { simulatedGames };
    }

    await this.db.updateFranchise(franchise);
    return { simulatedGames };
  }

  // =========================================================
  // Draft Date & Availability Helpers
  // =========================================================
  getDraftDates(franchise: Franchise): DraftDateInfo {
    const baseYear = this.getSeasonStartYear(franchise.season);
    // When in offseason, startOffseason has already bumped season to the upcoming season
    // (e.g. 20272028), so that year's June 25-26 is the active draft.
    const year = franchise.phase === 'offseason' ? baseYear : baseYear + 1;
    return {
      year,
      day1: `${year}-${DRAFT_DAY_1_ISO}`,
      day2: `${year}-${DRAFT_DAY_2_ISO}`,
      label: `June 25–26, ${year}`
    };
  }

  isDraftAvailable(franchise: Franchise): boolean {
    return franchise.phase === 'offseason';
  }

  getCurrentDraftDay(franchise: Franchise): { day: 1 | 2; dateLabel: string; roundsLabel: string } {
    const info = this.getDraftDates(franchise);
    const orderLen = Math.max(1, (franchise.draftOrder || []).length || 32);
    const idx = franchise.draftPickIndex || 0;
    const currentRound = Math.floor(idx / orderLen) + 1;
    if (currentRound <= 1) {
      return { day: 1, dateLabel: `June 25, ${info.year}`, roundsLabel: 'Day 1 • Round 1' };
    }
    const totalRounds = franchise.draftRounds || 3;
    return {
      day: 2,
      dateLabel: `June 26, ${info.year}`,
      roundsLabel: `Day 2 • Rounds 2–${totalRounds}`
    };
  }

  // =========================================================
  // Standings & Playoffs (Stanley Cup Bracket)
  // =========================================================
  sortStandings(list: FranchiseTeamStanding[]): FranchiseTeamStanding[] {
    return [...list].sort((a, b) =>
      b.points - a.points ||
      b.wins - a.wins ||
      b.goalDiff - a.goalDiff ||
      b.goalsFor - a.goalsFor
    );
  }

  getConferenceSeeds(franchise: Franchise, conference: 'Eastern' | 'Western'): FranchiseTeamStanding[] {
    const confTeams = this.sortStandings(
      (franchise.standings || []).filter(s => s.conference === conference)
    );
    const divs = conference === 'Eastern' ? ['Atlantic', 'Metropolitan'] : ['Central', 'Pacific'];
    const divTop: FranchiseTeamStanding[] = [];
    const remaining: FranchiseTeamStanding[] = [];

    divs.forEach(div => {
      const divList = confTeams.filter(s => s.division === div);
      divTop.push(...divList.slice(0, 3));
      remaining.push(...divList.slice(3));
    });

    const wildCards = this.sortStandings(remaining).slice(0, 2);
    const combined = this.sortStandings([...divTop, ...wildCards]).slice(0, 8);
    // Fallback if conference tagging is uneven
    if (combined.length < 8) {
      return confTeams.slice(0, 8);
    }
    return combined;
  }

  private startPlayoffsInMemory(franchise: Franchise, teams: Team[]): void {
    const eastSeeds = this.getConferenceSeeds(franchise, 'Eastern');
    const westSeeds = this.getConferenceSeeds(franchise, 'Western');

    const makeSeries = (
      id: string,
      round: 1 | 2 | 3 | 4,
      conference: 'Eastern' | 'Western' | 'Final',
      label: string,
      hi: { triCode: string; fullName: string },
      lo: { triCode: string; fullName: string }
    ): PlayoffSeries => ({
      id, round, conference, label,
      higherSeedTriCode: hi.triCode,
      higherSeedName: hi.fullName,
      lowerSeedTriCode: lo.triCode,
      lowerSeedName: lo.fullName,
      higherSeedWins: 0,
      lowerSeedWins: 0,
      games: []
    });

    const series: PlayoffSeries[] = [];
    if (eastSeeds.length >= 8) {
      series.push(
        makeSeries('r1-e1', 1, 'Eastern', 'East 1v8', eastSeeds[0], eastSeeds[7]),
        makeSeries('r1-e2', 1, 'Eastern', 'East 4v5', eastSeeds[3], eastSeeds[4]),
        makeSeries('r1-e3', 1, 'Eastern', 'East 2v7', eastSeeds[1], eastSeeds[6]),
        makeSeries('r1-e4', 1, 'Eastern', 'East 3v6', eastSeeds[2], eastSeeds[5])
      );
    }
    if (westSeeds.length >= 8) {
      series.push(
        makeSeries('r1-w1', 1, 'Western', 'West 1v8', westSeeds[0], westSeeds[7]),
        makeSeries('r1-w2', 1, 'Western', 'West 4v5', westSeeds[3], westSeeds[4]),
        makeSeries('r1-w3', 1, 'Western', 'West 2v7', westSeeds[1], westSeeds[6]),
        makeSeries('r1-w4', 1, 'Western', 'West 3v6', westSeeds[2], westSeeds[5])
      );
    }

    // Fallback if teams < 16
    if (series.length === 0) {
      const top = this.sortStandings(franchise.standings || []);
      if (top.length >= 2) {
        series.push(makeSeries('r4-f1', 4, 'Final', 'Stanley Cup Final', top[0], top[1]));
      }
    }

    franchise.playoffs = {
      season: franchise.season,
      round: series.length === 1 ? 4 : 1,
      series
    };
    franchise.phase = 'playoffs';
  }

  async startPlayoffs(franchise: Franchise, teams: Team[]): Promise<void> {
    this.startPlayoffsInMemory(franchise, teams);
    await this.db.updateFranchise(franchise);
  }

  async simPlayoffGame(
    franchise: Franchise,
    seriesId: string,
    teams: Team[],
    basePlayers: Player[],
    persist = true
  ): Promise<void> {
    const bracket = franchise.playoffs;
    if (!bracket) return;
    const series = bracket.series.find(s => s.id === seriesId);
    if (!series || series.winnerTriCode) return;

    const gameNum = series.games.length + 1;
    // Standard 2-2-1-1-1 home-ice format
    const hiIsHome = [1, 2, 5, 7].includes(gameNum);
    const homeCode = hiIsHome ? series.higherSeedTriCode : series.lowerSeedTriCode;
    const awayCode = hiIsHome ? series.lowerSeedTriCode : series.higherSeedTriCode;
    const homeTeam = teams.find(t => t.triCode === homeCode);
    const awayTeam = teams.find(t => t.triCode === awayCode);
    if (!homeTeam || !awayTeam) return;

    const homeRoster = this.getFranchiseRoster(franchise, homeCode, basePlayers);
    const awayRoster = this.getFranchiseRoster(franchise, awayCode, basePlayers);
    const sim = this.gameService.simulateWithRosters(
      homeTeam,
      homeRoster,
      awayTeam,
      awayRoster,
      franchise.id,
      franchise.simScoring || 'normal'
    );

    const isUserSeries = series.higherSeedTriCode === franchise.teamTriCode || series.lowerSeedTriCode === franchise.teamTriCode;
    let savedId: number | undefined;
    if (isUserSeries) {
      savedId = await this.db.saveGame(sim, true);
    }

    series.games.push({
      gameNumber: gameNum,
      homeTriCode: homeCode,
      awayTriCode: awayCode,
      homeGoals: sim.homeTeam.goals,
      awayGoals: sim.awayTeam.goals,
      winnerTriCode: sim.winnerTriCode,
      wentToOvertime: sim.wentToOvertime || sim.wentToShootout,
      simulatedGameId: savedId
    });

    if (sim.winnerTriCode === series.higherSeedTriCode) series.higherSeedWins += 1;
    else series.lowerSeedWins += 1;

    if (series.higherSeedWins >= 4 || series.lowerSeedWins >= 4) {
      series.winnerTriCode = series.higherSeedWins >= 4 ? series.higherSeedTriCode : series.lowerSeedTriCode;
      this.checkAdvancePlayoffRound(franchise, bracket, teams);
    }

    if (persist) {
      await this.db.updateFranchise(franchise);
    }
  }

  async simPlayoffSeries(
    franchise: Franchise,
    seriesId: string,
    teams: Team[],
    basePlayers: Player[]
  ): Promise<void> {
    const series = franchise.playoffs?.series.find(s => s.id === seriesId);
    if (!series) return;
    while (!series.winnerTriCode) {
      await this.simPlayoffGame(franchise, seriesId, teams, basePlayers, false);
    }
    await this.db.updateFranchise(franchise);
  }

  async simPlayoffRound(franchise: Franchise, teams: Team[], basePlayers: Player[]): Promise<void> {
    const bracket = franchise.playoffs;
    if (!bracket || bracket.championTriCode) return;
    const currentRound = bracket.round;
    const active = bracket.series.filter(s => s.round === currentRound && !s.winnerTriCode);
    for (const s of active) {
      while (!s.winnerTriCode) {
        await this.simPlayoffGame(franchise, s.id, teams, basePlayers, false);
      }
    }
    await this.db.updateFranchise(franchise);
  }

  private checkAdvancePlayoffRound(franchise: Franchise, bracket: PlayoffBracket, teams: Team[]): void {
    const roundSeries = bracket.series.filter(s => s.round === bracket.round);
    if (!roundSeries.every(s => !!s.winnerTriCode)) return;

    const getWinnerInfo = (s: PlayoffSeries) => {
      const code = s.winnerTriCode!;
      const name = code === s.higherSeedTriCode ? s.higherSeedName : s.lowerSeedName;
      return { triCode: code, fullName: name };
    };

    if (bracket.round === 4) {
      const finalSeries = roundSeries[0];
      const winner = getWinnerInfo(finalSeries);
      const runnerUpCode = winner.triCode === finalSeries.higherSeedTriCode
        ? finalSeries.lowerSeedTriCode
        : finalSeries.higherSeedTriCode;
      const runnerUpName = winner.triCode === finalSeries.higherSeedTriCode
        ? finalSeries.lowerSeedName
        : finalSeries.higherSeedName;

      bracket.championTriCode = winner.triCode;
      bracket.championName = winner.fullName;
      bracket.runnerUpTriCode = runnerUpCode;
      bracket.runnerUpName = runnerUpName;

      if (!franchise.stanleyCupHistory) franchise.stanleyCupHistory = [];
      const hiWins = finalSeries.higherSeedWins;
      const loWins = finalSeries.lowerSeedWins;
      franchise.stanleyCupHistory.unshift({
        season: this.formatSeasonLabel(franchise.season),
        winnerTriCode: winner.triCode,
        winnerName: winner.fullName,
        runnerUpTriCode: runnerUpCode,
        runnerUpName: runnerUpName,
        seriesScore: `${Math.max(hiWins, loWins)}-${Math.min(hiWins, loWins)}`
      });
      return;
    }

    const nextRound = (bracket.round + 1) as 2 | 3 | 4;
    const makePair = (id: string, conf: 'Eastern' | 'Western' | 'Final', label: string, a: PlayoffSeries, b: PlayoffSeries): PlayoffSeries => {
      const wa = getWinnerInfo(a);
      const wb = getWinnerInfo(b);
      return {
        id, round: nextRound, conference: conf, label,
        higherSeedTriCode: wa.triCode, higherSeedName: wa.fullName,
        lowerSeedTriCode: wb.triCode, lowerSeedName: wb.fullName,
        higherSeedWins: 0, lowerSeedWins: 0, games: []
      };
    };

    if (nextRound === 2) {
      const e = roundSeries.filter(s => s.conference === 'Eastern');
      const w = roundSeries.filter(s => s.conference === 'Western');
      if (e.length === 4) {
        bracket.series.push(
          makePair('r2-e1', 'Eastern', 'East Semi 1', e[0], e[1]),
          makePair('r2-e2', 'Eastern', 'East Semi 2', e[2], e[3])
        );
      }
      if (w.length === 4) {
        bracket.series.push(
          makePair('r2-w1', 'Western', 'West Semi 1', w[0], w[1]),
          makePair('r2-w2', 'Western', 'West Semi 2', w[2], w[3])
        );
      }
    } else if (nextRound === 3) {
      const e = roundSeries.filter(s => s.conference === 'Eastern');
      const w = roundSeries.filter(s => s.conference === 'Western');
      if (e.length === 2) bracket.series.push(makePair('r3-e', 'Eastern', 'Eastern Conf. Final', e[0], e[1]));
      if (w.length === 2) bracket.series.push(makePair('r3-w', 'Western', 'Western Conf. Final', w[0], w[1]));
    } else if (nextRound === 4) {
      if (roundSeries.length === 2) {
        bracket.series.push(makePair('r4-f', 'Final', 'Stanley Cup Final', roundSeries[0], roundSeries[1]));
      }
    }

    bracket.round = nextRound;
  }

  // =========================================================
  // Offseason: NHL Draft & Free Agency
  // =========================================================
  getNextGeneratedPlayerId(franchise: Franchise): number {
    const existingIds = [
      ...(franchise.generatedPlayers || []).map((p: any) => p.id || 0),
      ...(franchise.draftClass || []).map(p => p.id || 0)
    ];
    const maxId = existingIds.length ? Math.max(...existingIds) : 9_000_000;
    return Math.max(9_000_000, maxId) + 1;
  }

  computeDraftOrder(standings: FranchiseTeamStanding[], teams: Team[]): string[] {
    if (!standings?.length) return teams.map(t => t.triCode);
    // Reverse standings: lowest points pick first
    return [...standings]
      .sort((a, b) => a.points - b.points || a.wins - b.wins || a.goalDiff - b.goalDiff)
      .map(s => s.triCode);
  }

  generateDraftClass(draftYear: number, rounds = 3, startId = 9_000_001): DraftProspect[] {
    const total = Math.max(32, Math.min(224, rounds * 32));
    const prospects: DraftProspect[] = [];
    const usedNames = new Set<string>();

    const positions = ['C', 'LW', 'RW', 'D', 'D', 'C', 'LW', 'RW', 'G', 'D'];

    for (let i = 0; i < total; i++) {
      const rank = i + 1;
      const projectedRound = Math.ceil(rank / 32);
      const pos = i === 0 ? this.pickRandom(['C', 'D', 'LW', 'RW']) : this.pickRandom(positions);
      const isGoalie = pos === 'G';

      let name = '';
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = `${this.pickRandom(FIRST_NAMES)} ${this.pickRandom(LAST_NAMES)}`;
        if (!usedNames.has(candidate)) {
          name = candidate;
          usedNames.add(candidate);
          break;
        }
      }
      if (!name) name = `Prospect #${rank} (${draftYear})`;
      const [firstName, ...rest] = name.split(' ');
      const lastName = rest.join(' ') || 'Player';
      const origin = this.pickRandom(ORIGINS);

      let tier: DraftProspect['projectedTier'];
      let ovr: number;
      let pot: number;

      if (rank === 1) {
        tier = isGoalie ? 'Starter' : 'Franchise';
        ovr = this.randInt(78, 83);
        pot = this.randInt(92, 97);
      } else if (rank <= 5) {
        tier = isGoalie ? 'Starter' : 'Elite';
        ovr = this.randInt(73, 79);
        pot = this.randInt(88, 94);
      } else if (rank <= 16) {
        tier = isGoalie ? 'Starter' : 'Top-6 / Top-4';
        ovr = this.randInt(69, 75);
        pot = this.randInt(84, 90);
      } else if (rank <= 48) {
        tier = isGoalie ? 'Backup' : 'Middle-6 / Depth';
        ovr = this.randInt(64, 72);
        pot = this.randInt(78, 86);
      } else {
        tier = isGoalie ? 'Backup' : 'Middle-6 / Depth';
        ovr = this.randInt(59, 68);
        pot = this.randInt(73, 82);
      }

      const j = (n: number) => this.randInt(-n, n);
      let attributes: any;
      if (isGoalie) {
        const g = new GoalieAttributes();
        g.overall = ovr;
        g.reflexes = this.clamp(ovr + j(4), 55, 95);
        g.glove = this.clamp(ovr + j(4), 55, 95);
        g.blocker = this.clamp(ovr + j(4), 55, 95);
        g.angles = this.clamp(ovr + j(4), 55, 95);
        g.vision = this.clamp(ovr + j(4), 55, 95);
        g.fiveHole = this.clamp(ovr + j(4), 55, 95);
        g.breakaway = this.clamp(ovr + j(4), 55, 95);
        g.agility = this.clamp(ovr + j(4), 55, 95);
        g.speed = this.clamp(ovr + j(4), 55, 95);
        g.aggressiveness = this.clamp(ovr + j(5), 55, 95);
        g.passing = this.clamp(ovr - 4 + j(4), 50, 90);
        g.stickHandling = this.clamp(ovr - 4 + j(4), 50, 90);
        g.durability = this.clamp(ovr + j(5), 55, 95);
        g.poise = this.clamp(ovr - 2 + j(5), 55, 95);
        g.potential = pot;
        g.motivation = this.randInt(72, 92);
        attributes = g;
      } else {
        const s = new PlayerAttributes();
        const isD = pos === 'D';
        s.overall = ovr;
        s.offense = this.clamp((isD ? ovr - 4 : ovr + 3) + j(4), 55, 95);
        s.defense = this.clamp((isD ? ovr + 4 : ovr - 3) + j(4), 55, 95);
        s.shooting = this.clamp((isD ? ovr - 3 : ovr + 2) + j(5), 55, 95);
        s.passing = this.clamp(ovr + 1 + j(5), 55, 95);
        s.speed = this.clamp(ovr + 2 + j(5), 58, 96);
        s.agility = this.clamp(ovr + 2 + j(5), 58, 96);
        s.stickHandling = this.clamp((isD ? ovr - 3 : ovr + 2) + j(5), 55, 95);
        s.strength = this.clamp((isD ? ovr + 3 : ovr - 1) + j(6), 55, 95);
        s.checking = this.clamp((isD ? ovr + 4 : ovr - 3) + j(6), 52, 95);
        s.faceoffs = this.clamp(pos === 'C' ? ovr + j(5) : 55 + j(5), 45, 90);
        s.durability = this.clamp(ovr + 2 + j(6), 58, 95);
        s.fighting = this.randInt(50, 82);
        s.poise = this.clamp(ovr - 2 + j(5), 55, 92);
        s.potential = pot;
        s.motivation = this.randInt(72, 94);
        attributes = s;
      }

      const feet = isGoalie ? 6 : this.randInt(5, 6);
      const inches = feet === 5 ? this.randInt(9, 11) : this.randInt(0, 5);

      prospects.push({
        id: startId + i,
        rank,
        projectedRound,
        projectedTier: tier,
        firstName,
        lastName,
        fullName: name,
        positionCode: pos,
        nationality: origin.nationality,
        birthCity: this.pickRandom(origin.cities),
        age: Math.random() < 0.85 ? 18 : 19,
        height: `${feet}'${inches}"`,
        weightInPounds: this.randInt(175, 222),
        shootsCatches: Math.random() < 0.62 ? 'L' : 'R',
        overall: ovr,
        potential: pot,
        attributes
      });
    }

    return prospects;
  }

  async regenerateDraftClass(franchise: Franchise, rounds = 3): Promise<void> {
    franchise.draftRounds = rounds;
    const nextYear = this.getSeasonStartYear(franchise.season) + 1;
    franchise.draftClass = this.generateDraftClass(
      nextYear,
      rounds,
      this.getNextGeneratedPlayerId(franchise)
    );
    franchise.draftPickIndex = 0;
    franchise.draftCompleted = false;
    franchise.draftLog = [];
    await this.db.updateFranchise(franchise);
  }

  getCurrentDraftTeam(franchise: Franchise): string | undefined {
    const order = franchise.draftOrder || [];
    if (!order.length) return undefined;
    const idx = franchise.draftPickIndex || 0;
    const totalPicks = (franchise.draftRounds || 3) * order.length;
    if (idx >= totalPicks || franchise.draftCompleted) return undefined;
    return order[idx % order.length];
  }

  private prospectToPlayer(prospect: DraftProspect, teamTriCode: string, overallPick: number, draftYear: number): Player {
    const p = new Player();
    p.id = prospect.id;
    p.teamId = teamTriCode;
    p.active = true;
    p.fullName = prospect.fullName;
    p.firstName = prospect.firstName;
    p.lastName = prospect.lastName;
    p.headshot = '';
    p.primaryNumber = this.randInt(10, 97);
    p.jerseyNumber = p.primaryNumber;
    p.sweaterNumber = Number(p.primaryNumber);
    p.birthDate = `${draftYear - prospect.age}-04-15`;
    p.currentAge = prospect.age;
    p.birthCity = prospect.birthCity;
    p.birthStateProvince = '';
    p.birthCountry = prospect.nationality;
    p.nationality = prospect.nationality;
    p.height = prospect.height;
    p.heightInInches = 72;
    p.heightInCentimeters = 183;
    p.weight = prospect.weightInPounds;
    p.weightInPounds = prospect.weightInPounds;
    p.weightInKilograms = Math.round(prospect.weightInPounds * 0.4536);
    p.alternateCaptain = false;
    p.captain = false;
    p.rookie = true;
    p.shootsCatches = prospect.shootsCatches;
    p.rosterStatus = 'Y';
    p.positionCode = prospect.positionCode;
    p.attributes = prospect.attributes;
    p.seasonTotals = [];
    p.draftDetails = {
      year: draftYear,
      round: Math.ceil(overallPick / 32),
      pickInRound: ((overallPick - 1) % 32) + 1,
      overallPick,
      teamAbbrev: teamTriCode
    } as any;
    return p;
  }

  async makeDraftPick(franchise: Franchise, prospectId: number, persist = true): Promise<DraftPickResult | null> {
    if (!this.isDraftAvailable(franchise)) return null;
    const order = franchise.draftOrder || [];
    const teamTriCode = this.getCurrentDraftTeam(franchise);
    if (!teamTriCode) return null;

    const prospect = (franchise.draftClass || []).find(p => p.id === prospectId && !p.draftedByTriCode);
    if (!prospect) return null;

    const idx = franchise.draftPickIndex || 0;
    const overall = idx + 1;
    const round = Math.floor(idx / order.length) + 1;
    const pickInRound = (idx % order.length) + 1;

    prospect.draftedByTriCode = teamTriCode;
    prospect.draftedOverall = overall;

    const draftYear = this.getSeasonStartYear(franchise.season);
    const createdPlayer = this.prospectToPlayer(prospect, teamTriCode, overall, draftYear);

    if (!franchise.generatedPlayers) franchise.generatedPlayers = [];
    franchise.generatedPlayers.push(createdPlayer);
    if (!franchise.playerTeamMap) franchise.playerTeamMap = {};
    franchise.playerTeamMap[createdPlayer.id] = teamTriCode;
    if (!franchise.contracts) franchise.contracts = {};
    franchise.contracts[createdPlayer.id] = {
      playerId: createdPlayer.id,
      salary: 950_000,
      yearsRemaining: 3,
      totalYears: 3,
      clause: 'NONE',
      status: 'elc',
      signedSeason: franchise.season
    };

    const pickResult: DraftPickResult = {
      overall, round, pickInRound, teamTriCode,
      prospectId: prospect.id,
      playerName: prospect.fullName,
      positionCode: prospect.positionCode,
      overallRating: prospect.overall,
      potential: prospect.potential
    };

    if (!franchise.draftLog) franchise.draftLog = [];
    franchise.draftLog.unshift(pickResult);
    franchise.draftPickIndex = idx + 1;

    const totalPicks = (franchise.draftRounds || 3) * order.length;
    const remaining = (franchise.draftClass || []).some(p => !p.draftedByTriCode);
    if (franchise.draftPickIndex >= totalPicks || !remaining) {
      franchise.draftCompleted = true;
    }

    if (persist) {
      await this.db.updateFranchise(franchise);
    }
    return pickResult;
  }

  async simNextDraftPick(franchise: Franchise, persist = true): Promise<DraftPickResult | null> {
    if (!this.isDraftAvailable(franchise)) return null;
    const team = this.getCurrentDraftTeam(franchise);
    if (!team) return null;
    const available = (franchise.draftClass || [])
      .filter(p => !p.draftedByTriCode)
      .sort((a, b) => a.rank - b.rank);
    if (!available.length) {
      franchise.draftCompleted = true;
      if (persist) await this.db.updateFranchise(franchise);
      return null;
    }
    // AI picks from top 3 available with slight randomness
    const topPool = available.slice(0, Math.min(3, available.length));
    const chosen = this.pickRandom(topPool);
    return this.makeDraftPick(franchise, chosen.id, persist);
  }

  async simDraftUntilUserOrEnd(franchise: Franchise): Promise<number> {
    if (!this.isDraftAvailable(franchise)) return 0;
    let picks = 0;
    while (!franchise.draftCompleted) {
      const team = this.getCurrentDraftTeam(franchise);
      if (!team || team === franchise.teamTriCode) break;
      const res = await this.simNextDraftPick(franchise, false);
      if (!res) break;
      picks++;
    }
    await this.db.updateFranchise(franchise);
    return picks;
  }

  async simRestOfDraft(franchise: Franchise): Promise<number> {
    if (!this.isDraftAvailable(franchise)) return 0;
    let picks = 0;
    while (!franchise.draftCompleted) {
      const res = await this.simNextDraftPick(franchise, false);
      if (!res) break;
      picks++;
    }
    await this.db.updateFranchise(franchise);
    return picks;
  }

  async startOffseason(franchise: Franchise, teams: Team[], basePlayers: Player[]): Promise<void> {
    // Advance season string (e.g., 20262027 -> 20272028)
    const nextStartYear = this.getSeasonStartYear(franchise.season) + 1;
    franchise.season = `${nextStartYear}${nextStartYear + 1}`;
    franchise.seasonNumber = (franchise.seasonNumber || 1) + 1;
    franchise.phase = 'offseason';

    // Set draft order based on standings (worst team picks 1st)
    franchise.draftOrder = this.computeDraftOrder(franchise.standings || [], teams);
    franchise.draftPickIndex = 0;
    franchise.draftCompleted = false;
    franchise.draftLog = [];
    franchise.freeAgencyCompleted = false;

    // Generate a fresh draft class
    franchise.draftClass = this.generateDraftClass(
      nextStartYear,
      franchise.draftRounds || 3,
      this.getNextGeneratedPlayerId(franchise)
    );

    // Age players & decrement contracts; expiring players become Free Agents
    if (!franchise.playerAgeOffsets) franchise.playerAgeOffsets = {};
    if (!franchise.contracts) franchise.contracts = {};
    if (!franchise.playerTeamMap) franchise.playerTeamMap = {};

    const allPlayers = this.getAllFranchisePlayers(franchise, basePlayers);
    allPlayers.forEach(p => {
      franchise.playerAgeOffsets![p.id] = (franchise.playerAgeOffsets![p.id] || 0) + 1;
      const c = this.getPlayerContract(franchise, p);
      const teamCode = this.getPlayerTeam(franchise, p);
      if (teamCode !== 'FA') {
        const nextYears = Math.max(0, c.yearsRemaining - 1);
        if (nextYears === 0) {
          franchise.playerTeamMap![p.id] = 'FA';
          franchise.contracts![p.id] = {
            ...c,
            yearsRemaining: 0,
            clause: 'NONE',
            clauseWaived: false,
            modifiedNtcList: [],
            status: (p.currentAge || 24) <= 25 ? 'rfa' : 'ufa'
          };
        } else {
          franchise.contracts![p.id] = {
            ...c,
            yearsRemaining: nextYears
          };
        }
      }
    });

    await this.db.updateFranchise(franchise);
  }

  async signFreeAgent(
    franchise: Franchise,
    playerId: number,
    teamTriCode: string,
    salary: number,
    years: number,
    clause: ContractClause,
    basePlayers: Player[]
  ): Promise<{ ok: boolean; error?: string }> {
    const player = this.getPlayerById(franchise, playerId, basePlayers);
    if (!player) return { ok: false, error: 'Player not found.' };

    if (franchise.salaryCapEnabled) {
      const cap = this.getTeamCapSummary(franchise, teamTriCode, basePlayers);
      if (cap.capHit + salary > cap.capCeiling) {
        return {
          ok: false,
          error: `Signing exceeds the salary cap by ${this.formatMoney(cap.capHit + salary - cap.capCeiling)}.`
        };
      }
    }

    if (!franchise.playerTeamMap) franchise.playerTeamMap = {};
    if (!franchise.contracts) franchise.contracts = {};
    franchise.playerTeamMap[playerId] = teamTriCode;
    franchise.contracts[playerId] = {
      playerId,
      salary: Math.max(775_000, Math.round(salary / 25_000) * 25_000),
      yearsRemaining: Math.max(1, Math.min(8, years)),
      totalYears: Math.max(1, Math.min(8, years)),
      clause,
      modifiedNtcTeams: clause === 'M-NTC' ? 10 : undefined,
      modifiedNtcList: clause === 'M-NTC' ? [] : undefined,
      clauseWaived: false,
      status: 'signed',
      signedSeason: franchise.season
    };

    await this.db.updateFranchise(franchise);
    return { ok: true };
  }

  async simAiFreeAgency(franchise: Franchise, teams: Team[], basePlayers: Player[]): Promise<number> {
    const fas = this.getFreeAgents(franchise, basePlayers);
    const aiTeams = this.shuffle(teams.filter(t => t.triCode !== franchise.teamTriCode));
    let signed = 0;

    for (const p of fas.slice(0, 45)) {
      const ask = this.suggestedContract(p);
      const suitors = aiTeams.filter(t => {
        const cap = this.getTeamCapSummary(franchise, t.triCode, basePlayers);
        return !franchise.salaryCapEnabled || cap.capSpace >= ask.salary;
      });
      if (!suitors.length) continue;
      const winner = suitors[0];
      franchise.playerTeamMap![p.id] = winner.triCode;
      franchise.contracts![p.id] = {
        playerId: p.id,
        salary: ask.salary,
        yearsRemaining: ask.years,
        totalYears: ask.years,
        clause: ask.clause,
        modifiedNtcTeams: ask.clause === 'M-NTC' ? 10 : undefined,
        modifiedNtcList: [],
        clauseWaived: false,
        status: 'signed',
        signedSeason: franchise.season
      };
      signed++;
    }

    franchise.freeAgencyCompleted = true;
    await this.db.updateFranchise(franchise);
    return signed;
  }

  async startNewSeason(franchise: Franchise, teams: Team[]): Promise<void> {
    const startYear = this.getSeasonStartYear(franchise.season);
    franchise.record = this.emptyRecord();
    franchise.preseasonRecord = this.emptyRecord();
    franchise.gamesPlayed = 0;
    franchise.phase = 'preseason';
    franchise.playoffs = undefined;
    franchise.standings = this.createInitialStandings(teams);
    franchise.teamStats = this.createInitialTeamStats(teams);
    franchise.playerStats = {};
    franchise.schedule = this.generateSchedule(franchise.teamTriCode, teams, startYear);
    await this.db.updateFranchise(franchise);
  }

  // =========================================================
  // Trade Center (NMC / NTC / M-NTC + Cap Validation)
  // =========================================================
  calculateTradeValue(player: Player, contract: PlayerContract): number {
    const ovr = player.attributes?.overall ?? 72;
    const pot = (player.attributes as any)?.potential ?? ovr + 2;
    const age = player.currentAge || 25;

    let value = Math.pow(Math.max(1, ovr - 55), 1.65) * 2.2;
    if (age <= 23) value += Math.max(0, pot - ovr) * 9;
    else if (age >= 32) value *= 0.78;
    else if (age >= 35) value *= 0.55;

    // Slight surplus value adjustment based on AAV vs fair value
    const fair = this.suggestedContract(player).salary;
    const surplusM = (fair - (contract.salary || 0)) / 1_000_000;
    value += surplusM * 14;

    return Math.max(10, Math.round(value));
  }

  validateTrade(
    franchise: Franchise,
    userPlayerIds: number[],
    targetPlayerIds: number[],
    targetTeamTriCode: string,
    basePlayers: Player[]
  ): TradeValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const blockedClausePlayers: TradeValidationResult['blockedClausePlayers'] = [];

    if (!userPlayerIds.length && !targetPlayerIds.length) {
      errors.push('Select at least one player from each team to propose a trade.');
    } else if (!userPlayerIds.length || !targetPlayerIds.length) {
      errors.push('Both teams must include at least one player in the trade.');
    }

    const userPlayers = userPlayerIds.map(id => this.getPlayerById(franchise, id, basePlayers)).filter((p): p is Player => !!p);
    const targetPlayers = targetPlayerIds.map(id => this.getPlayerById(franchise, id, basePlayers)).filter((p): p is Player => !!p);

    const checkClauses = (players: Player[], destination: string) => {
      players.forEach(p => {
        const c = this.getPlayerContract(franchise, p);
        if (c.clauseWaived || c.clause === 'NONE') return;

        if (c.clause === 'NMC') {
          const reason = `${p.fullName} has a full No-Movement Clause (NMC) and cannot be traded unless waived.`;
          blockedClausePlayers.push({ player: p, contract: c, reason });
          errors.push(reason);
        } else if (c.clause === 'NTC') {
          const reason = `${p.fullName} has a full No-Trade Clause (NTC) and blocks any trade unless waived.`;
          blockedClausePlayers.push({ player: p, contract: c, reason });
          errors.push(reason);
        } else if (c.clause === 'M-NTC') {
          if (c.modifiedNtcList?.includes(destination)) {
            const reason = `${p.fullName} has a Modified NTC listing ${destination} on their no-trade list.`;
            blockedClausePlayers.push({ player: p, contract: c, reason });
            errors.push(reason);
          } else {
            warnings.push(`${p.fullName} has a Modified NTC, but ${destination} is not on their no-trade list.`);
          }
        }
      });
    };

    checkClauses(userPlayers, targetTeamTriCode);
    checkClauses(targetPlayers, franchise.teamTriCode);

    const userSentSalary = userPlayers.reduce((sum, p) => sum + this.getPlayerContract(franchise, p).salary, 0);
    const userReceivedSalary = targetPlayers.reduce((sum, p) => sum + this.getPlayerContract(franchise, p).salary, 0);
    const userSentValue = userPlayers.reduce((sum, p) => sum + this.calculateTradeValue(p, this.getPlayerContract(franchise, p)), 0);
    const userReceivedValue = targetPlayers.reduce((sum, p) => sum + this.calculateTradeValue(p, this.getPlayerContract(franchise, p)), 0);

    const userCap = this.getTeamCapSummary(franchise, franchise.teamTriCode, basePlayers);
    const targetCap = this.getTeamCapSummary(franchise, targetTeamTriCode, basePlayers);
    const userCapAfter = userCap.capSpace + userSentSalary - userReceivedSalary;
    const targetCapAfter = targetCap.capSpace + userReceivedSalary - userSentSalary;

    if (franchise.salaryCapEnabled) {
      if (userCapAfter < 0) {
        errors.push(`Your team would exceed the salary cap by ${this.formatMoney(Math.abs(userCapAfter))}.`);
      }
      if (targetCapAfter < 0) {
        errors.push(`${targetTeamTriCode} would exceed the salary cap by ${this.formatMoney(Math.abs(targetCapAfter))}.`);
      }
    }

    const acceptThreshold = franchise.tradeDifficulty === 'easy'
      ? 0.55
      : franchise.tradeDifficulty === 'hard'
      ? 0.88
      : 0.72;
    if (userReceivedValue > 0 && userSentValue > 0 && userSentValue < userReceivedValue * acceptThreshold) {
      warnings.push(`${targetTeamTriCode} may view this offer as slightly under value. Consider adding more value.`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      blockedClausePlayers,
      userSentValue,
      userReceivedValue,
      userSentSalary,
      userReceivedSalary,
      userCapAfter,
      targetCapAfter
    };
  }

  async executeTrade(
    franchise: Franchise,
    userPlayerIds: number[],
    targetPlayerIds: number[],
    targetTeamTriCode: string,
    basePlayers: Player[]
  ): Promise<{ ok: boolean; validation: TradeValidationResult; record?: TradeRecord }> {
    const validation = this.validateTrade(franchise, userPlayerIds, targetPlayerIds, targetTeamTriCode, basePlayers);
    if (!validation.valid) {
      return { ok: false, validation };
    }

    if (!franchise.playerTeamMap) franchise.playerTeamMap = {};

    const toAsset = (p: Player): TradeAsset => {
      const c = this.getPlayerContract(franchise, p);
      return {
        playerId: p.id,
        fullName: p.fullName,
        positionCode: p.positionCode,
        overall: p.attributes?.overall ?? 75,
        salary: c.salary,
        clause: c.clause
      };
    };

    const sentAssets: TradeAsset[] = [];
    userPlayerIds.forEach(id => {
      const p = this.getPlayerById(franchise, id, basePlayers);
      if (p) {
        sentAssets.push(toAsset(p));
        franchise.playerTeamMap![id] = targetTeamTriCode;
        if (franchise.contracts?.[id]) franchise.contracts[id].clauseWaived = false;
      }
    });

    const receivedAssets: TradeAsset[] = [];
    targetPlayerIds.forEach(id => {
      const p = this.getPlayerById(franchise, id, basePlayers);
      if (p) {
        receivedAssets.push(toAsset(p));
        franchise.playerTeamMap![id] = franchise.teamTriCode;
        if (franchise.contracts?.[id]) franchise.contracts[id].clauseWaived = false;
      }
    });

    const record: TradeRecord = {
      id: `trade-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      season: this.formatSeasonLabel(franchise.season),
      fromTeamTriCode: franchise.teamTriCode,
      toTeamTriCode: targetTeamTriCode,
      sentAssets,
      receivedAssets
    };

    if (!franchise.tradeHistory) franchise.tradeHistory = [];
    franchise.tradeHistory.unshift(record);
    await this.db.updateFranchise(franchise);
    return { ok: true, validation, record };
  }
}
