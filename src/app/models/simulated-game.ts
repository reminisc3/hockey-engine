export interface SimPeriodScore {
  period: string;
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
}

export interface SimEvent {
  period: number;
  periodLabel: string;
  clock: string;
  teamTriCode: string;
  type: 'goal' | 'shot' | 'save' | 'hit' | 'penalty' | 'faceoff' | 'powerplay-goal' | 'shorthanded-goal' | 'shootout-goal';
  description: string;
  playerId?: number;
  playerName?: string;
}

export interface SimPlayerBoxScore {
  playerId: number;
  fullName: string;
  positionCode: string;
  sweaterNumber?: number;
  teamTriCode: string;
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
  saves?: number;
  shotsAgainst?: number;
  goalsAgainst?: number;
  savePct?: number;
}

export interface SimTeamBoxScore {
  teamId: number;
  triCode: string;
  fullName: string;
  goals: number;
  shots: number;
  hits: number;
  blocks: number;
  faceoffsWon: number;
  faceoffsTotal: number;
  powerPlays: number;
  powerPlayGoals: number;
  penaltyMinutes: number;
  overallRating: number;
  offenseRating: number;
  defenseRating: number;
  goalieRating: number;
}

export interface SimStar {
  rank: 1 | 2 | 3;
  playerId: number;
  fullName: string;
  teamTriCode: string;
  positionCode: string;
  summary: string;
}

export interface SimulatedGame {
  id?: number;
  franchiseId?: number;
  playedAt: string;
  homeTeam: SimTeamBoxScore;
  awayTeam: SimTeamBoxScore;
  winnerTriCode: string;
  wentToOvertime: boolean;
  wentToShootout: boolean;
  periodScores: SimPeriodScore[];
  homePlayers: SimPlayerBoxScore[];
  awayPlayers: SimPlayerBoxScore[];
  stars: SimStar[];
  events: SimEvent[];
}
