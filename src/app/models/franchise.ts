export interface FranchiseRecord {
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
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
}
