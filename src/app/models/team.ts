import { Division } from './division';
import { Player } from './player';
import { GameStats } from './game-stats';
import { TeamLine } from './team-line';

export class Team {
  id: number;
  name: string;
  fullName: string;
  franchiseId: number;
  leagueId: number;
  rawTriCode: string;
  triCode: string;
  link?: string;
  venue: {
    name: string;
    link?: string;
    city: string;
    timeZone?: {
      id: string;
      offset: number;
      tz: string;
    };
  };
  abbreviation: string;
  teamName: string;
  locationName: string;
  firstYearOfPlay?: string | number;
  division: Division;
  conference: {
    id: number;
    name: string;
    link?: string;
  };
  franchise: {
    franchiseId: number;
    teamName: string;
    link?: string;
  };
  shortName: string;
  officialSiteUrl?: string;
  active?: boolean;
  roster?: Player[];
  gameStats?: GameStats;
  lines: TeamLine[] = [];

  constructor() {}

  /**
   * Build lines from a provided roster based on player attributes.
   * Pure helper (does not call Angular inject()) so Team can be used anywhere.
   */
  buildLinesFromRoster(players: Player[]): TeamLine[] {
    if (!players || players.length === 0) {
      return [];
    }

    const skaters = players.filter(p => p.positionCode !== 'G');
    const overallOf = (p: Player) => p.attributes?.overall ?? 70;
    const defenseOf = (p: Player) =>
      p.attributes && 'defense' in p.attributes ? p.attributes.defense : overallOf(p);

    const pickBest = (
      pos: string,
      currentLine: TeamLine,
      existingLines: TeamLine[],
      pool: Player[]
    ): Player | undefined => {
      const usedInExisting = new Set(
        existingLines.flatMap(l => l.players.map(pl => pl.id))
      );
      const usedInCurrent = new Set(currentLine.players.map(pl => pl.id));

      return (
        pool.find(p => !usedInExisting.has(p.id) && !usedInCurrent.has(p.id) && p.positionCode === pos) ||
        pool.find(p => !usedInCurrent.has(p.id) && p.positionCode === pos) ||
        pool.find(p => !usedInCurrent.has(p.id))
      );
    };

    const lines: TeamLine[] = [];
    const topOverall = [...skaters].sort((a, b) => overallOf(b) - overallOf(a));
    const topDefense = [...skaters].sort((a, b) => defenseOf(b) - defenseOf(a));

    const evenStrengthPos = ['C', 'LW', 'RW', 'D', 'D'];
    for (let i = 1; i <= 4; i++) {
      const line = new TeamLine();
      line.lineNumber = i;
      for (const pos of evenStrengthPos) {
        const p = pickBest(pos, line, lines, topOverall);
        if (p) line.players.push(p);
      }
      lines.push(line);
    }

    const ppPos = ['C', 'LW', 'RW', 'D', 'D'];
    const ppLines: TeamLine[] = [];
    for (let i = 1; i <= 2; i++) {
      const line = new TeamLine();
      line.lineNumber = i;
      line.powerPlay = true;
      for (const pos of ppPos) {
        const p = pickBest(pos, line, ppLines, topOverall);
        if (p) line.players.push(p);
      }
      ppLines.push(line);
      lines.push(line);
    }

    const pkPos = ['C', 'RW', 'D', 'D'];
    const pkLines: TeamLine[] = [];
    for (let i = 1; i <= 3; i++) {
      const line = new TeamLine();
      line.lineNumber = i;
      line.penaltyKill = true;
      for (const pos of pkPos) {
        const p = pickBest(pos, line, pkLines, topDefense);
        if (p) line.players.push(p);
      }
      pkLines.push(line);
      lines.push(line);
    }

    this.lines = lines;
    return lines;
  }
}
