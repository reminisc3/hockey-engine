export interface FranchiseRecord {
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
}

export type SeasonPhase = 'preseason' | 'regular' | 'playoffs' | 'offseason';

export type TradeDifficulty = 'easy' | 'normal' | 'hard';
export type SimScoringSetting = 'low' | 'normal' | 'high';

export type ContractClause = 'NONE' | 'NTC' | 'M-NTC' | 'NMC';

export type ScheduleViewMode = 'board' | 'calendar';

export interface PlayerContract {
  playerId: number;
  salary: number; // Annual Average Value (AAV) in USD
  yearsRemaining: number;
  totalYears: number;
  clause: ContractClause;
  modifiedNtcTeams?: number; // e.g. 10-team no-trade list
  modifiedNtcList?: string[]; // triCodes the player refuses to be traded to
  clauseWaived?: boolean;
  status: 'signed' | 'elc' | 'rfa' | 'ufa';
  signedSeason: string;
}

export interface ScheduledGame {
  id: string;
  date: string; // YYYY-MM-DD
  gameNumber: number; // 1..6 preseason, 1..84 regular
  phase: 'preseason' | 'regular';
  homeTriCode: string;
  awayTriCode: string;
  played: boolean;
  simulatedGameId?: number;
  homeGoals?: number;
  awayGoals?: number;
  winnerTriCode?: string;
  wentToOvertime?: boolean;
  wentToShootout?: boolean;
}

export interface PlayoffSeriesGame {
  gameNumber: number;
  homeTriCode: string;
  awayTriCode: string;
  homeGoals: number;
  awayGoals: number;
  winnerTriCode: string;
  wentToOvertime: boolean;
  simulatedGameId?: number;
}

export interface PlayoffSeries {
  id: string;
  round: 1 | 2 | 3 | 4;
  conference: 'Eastern' | 'Western' | 'Final';
  label: string;
  higherSeedTriCode: string;
  higherSeedName: string;
  lowerSeedTriCode: string;
  lowerSeedName: string;
  higherSeedWins: number;
  lowerSeedWins: number;
  winnerTriCode?: string;
  games: PlayoffSeriesGame[];
}

export interface PlayoffBracket {
  season: string;
  round: 1 | 2 | 3 | 4;
  series: PlayoffSeries[];
  championTriCode?: string;
  championName?: string;
  runnerUpTriCode?: string;
  runnerUpName?: string;
}

export interface StanleyCupWinner {
  season: string;
  winnerTriCode: string;
  winnerName: string;
  runnerUpTriCode: string;
  runnerUpName: string;
  seriesScore: string;
}

export interface FranchiseTeamStanding {
  triCode: string;
  teamId: number;
  fullName: string;
  conference: string;
  division: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  streak?: string;
}

export interface FranchisePlayerStatLine {
  playerId: number;
  fullName: string;
  positionCode: string;
  teamTriCode: string;
  isGoalie: boolean;
  gamesPlayed: number;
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
  // Goalie stats
  wins: number;
  losses: number;
  otLosses: number;
  saves: number;
  shotsAgainst: number;
  goalsAgainst: number;
  shutouts: number;
}

export interface FranchiseTeamStatLine {
  triCode: string;
  fullName: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  shotsFor: number;
  shotsAgainst: number;
  hits: number;
  blocks: number;
  powerPlays: number;
  powerPlayGoals: number;
  penaltyMinutes: number;
  faceoffsWon: number;
  faceoffsTotal: number;
}

export interface DraftProspect {
  id: number; // generated player id (negative or >= 9000000)
  rank: number;
  projectedRound: number;
  projectedTier: 'Franchise' | 'Elite' | 'Top-6 / Top-4' | 'Middle-6 / Depth' | 'Starter' | 'Backup';
  firstName: string;
  lastName: string;
  fullName: string;
  positionCode: string;
  nationality: string;
  birthCity: string;
  age: number;
  height: string;
  weightInPounds: number;
  shootsCatches: string;
  overall: number;
  potential: number;
  draftedByTriCode?: string;
  draftedOverall?: number;
  attributes: any;
}

export interface DraftPickResult {
  overall: number;
  round: number;
  pickInRound: number;
  teamTriCode: string;
  prospectId: number;
  playerName: string;
  positionCode: string;
  overallRating: number;
  potential: number;
}

export interface TradeAsset {
  playerId: number;
  fullName: string;
  positionCode: string;
  overall: number;
  salary: number;
  clause: ContractClause;
}

export interface TradeRecord {
  id: string;
  date: string;
  season: string;
  fromTeamTriCode: string;
  toTeamTriCode: string;
  sentAssets: TradeAsset[];
  receivedAssets: TradeAsset[];
}

export interface Franchise {
  id?: number;
  name: string;
  teamId: number;
  teamTriCode: string;
  teamName: string;
  season: string;
  createdAt: string;
  updatedAt: string;
  record: FranchiseRecord;
  gamesPlayed: number;
  difficulty: 'rookie' | 'pro' | 'all-star' | 'superstar';
  salaryCapEnabled: boolean;
  tradeDifficulty?: TradeDifficulty;
  simScoring?: SimScoringSetting;
  injuriesEnabled?: boolean;
  autoSignFreeAgents?: boolean;

  // Extended franchise state (optional for backward compatibility with older saves)
  seasonNumber?: number;
  phase?: SeasonPhase;
  salaryCap?: number;
  scheduleViewMode?: ScheduleViewMode;
  schedule?: ScheduledGame[];
  preseasonRecord?: FranchiseRecord;
  playoffs?: PlayoffBracket;
  stanleyCupHistory?: StanleyCupWinner[];
  standings?: FranchiseTeamStanding[];
  playerTeamMap?: Record<number, string>; // playerId -> triCode or 'FA'
  contracts?: Record<number, PlayerContract>;
  generatedPlayers?: any[];
  playerAgeOffsets?: Record<number, number>;
  playerStats?: Record<number, FranchisePlayerStatLine>;
  careerStats?: Record<number, FranchisePlayerStatLine>;
  teamStats?: Record<string, FranchiseTeamStatLine>;
  draftClass?: DraftProspect[];
  draftOrder?: string[];
  draftRounds?: number;
  draftPickIndex?: number;
  draftCompleted?: boolean;
  draftLog?: DraftPickResult[];
  freeAgencyCompleted?: boolean;
  tradeHistory?: TradeRecord[];
}
