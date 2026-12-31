import { Injectable } from '@angular/core';
import {
  Player,
  SimulatedGame,
  SimEvent,
  SimPeriodScore,
  SimPlayerBoxScore,
  SimStar,
  SimTeamBoxScore,
  Team
} from '../models/models';
import { DatabaseService } from './database.service';

export interface TeamRatingSummary {
  overall: number;
  offense: number;
  defense: number;
  goalie: number;
}

@Injectable({
  providedIn: 'root'
})
export class GameService {
  constructor(private db: DatabaseService) {}

  computeTeamRatings(roster: Player[]): TeamRatingSummary {
    if (!roster.length) {
      return { overall: 75, offense: 75, defense: 75, goalie: 75 };
    }

    const forwards = roster.filter(p => ['C', 'LW', 'RW', 'L', 'R'].includes(p.positionCode));
    const defensemen = roster.filter(p => p.positionCode === 'D');
    const goalies = roster
      .filter(p => p.positionCode === 'G')
      .sort((a, b) => (b.attributes?.overall ?? 75) - (a.attributes?.overall ?? 75));

    const avg = (items: Player[], getter: (p: Player) => number): number => {
      if (!items.length) return 75;
      return Math.round(items.reduce((acc, p) => acc + getter(p), 0) / items.length);
    };

    const offense = avg(forwards.length ? forwards : roster, p =>
      p.attributes && 'offense' in p.attributes ? p.attributes.offense : p.attributes?.overall ?? 75
    );
    const defense = avg(defensemen.length ? defensemen : roster, p =>
      p.attributes && 'defense' in p.attributes ? p.attributes.defense : p.attributes?.overall ?? 75
    );
    const starter = goalies[0];
    const goalie = starter?.attributes?.overall ?? 78;
    const overall = Math.round(offense * 0.4 + defense * 0.35 + goalie * 0.25);

    return { overall, offense, defense, goalie };
  }

  private getSkaterAttr(player: Player, key: string, fallback = 75): number {
    const attrs: any = player.attributes;
    return typeof attrs?.[key] === 'number' ? attrs[key] : attrs?.overall ?? fallback;
  }

  private getGoalieRating(goalie?: Player): number {
    if (!goalie?.attributes) return 78;
    const a: any = goalie.attributes;
    const components = [a.reflexes, a.glove, a.blocker, a.angles, a.vision, a.fiveHole, a.poise]
      .filter((v): v is number => typeof v === 'number');
    if (!components.length) return a.overall ?? 78;
    return components.reduce((s, v) => s + v, 0) / components.length;
  }

  private weightedPick(players: Player[], weightFn: (p: Player) => number): Player {
    const weights = players.map(p => Math.max(1, weightFn(p)));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < players.length; i++) {
      r -= weights[i];
      if (r <= 0) return players[i];
    }
    return players[players.length - 1];
  }

  private formatClock(secondsRemaining: number): string {
    const clamped = Math.max(0, Math.floor(secondsRemaining));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  private initBoxScore(player: Player, triCode: string): SimPlayerBoxScore {
    const isGoalie = player.positionCode === 'G';
    return {
      playerId: player.id,
      fullName: player.fullName || `${player.firstName} ${player.lastName}`,
      positionCode: player.positionCode,
      sweaterNumber: player.sweaterNumber,
      teamTriCode: triCode,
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
      ...(isGoalie ? { saves: 0, shotsAgainst: 0, goalsAgainst: 0, savePct: 1 } : {})
    };
  }

  async simulateMatchup(homeTeam: Team, awayTeam: Team, franchiseId?: number): Promise<SimulatedGame> {
    const [homeRoster, awayRoster] = await Promise.all([
      this.db.getRoster(homeTeam.triCode),
      this.db.getRoster(awayTeam.triCode)
    ]);

    const result = this.simulateWithRosters(homeTeam, homeRoster, awayTeam, awayRoster, franchiseId);
    const savedId = await this.db.saveGame(result);
    result.id = savedId;
    return result;
  }

  simulateWithRosters(
    homeTeam: Team,
    homeRoster: Player[],
    awayTeam: Team,
    awayRoster: Player[],
    franchiseId?: number,
    scoringLevel: 'low' | 'normal' | 'high' = 'normal'
  ): SimulatedGame {
    const scoringMult = scoringLevel === 'low' ? 0.85 : scoringLevel === 'high' ? 1.18 : 1.0;
    const homeRatings = this.computeTeamRatings(homeRoster);
    const awayRatings = this.computeTeamRatings(awayRoster);

    const homeSkaters = homeRoster.filter(p => p.positionCode !== 'G');
    const awaySkaters = awayRoster.filter(p => p.positionCode !== 'G');
    const homeGoalie = [...homeRoster]
      .filter(p => p.positionCode === 'G')
      .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0))[0];
    const awayGoalie = [...awayRoster]
      .filter(p => p.positionCode === 'G')
      .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0))[0];

    const homeGoalieRating = this.getGoalieRating(homeGoalie);
    const awayGoalieRating = this.getGoalieRating(awayGoalie);

    const homeBox = new Map<number, SimPlayerBoxScore>();
    const awayBox = new Map<number, SimPlayerBoxScore>();
    homeRoster.forEach(p => homeBox.set(p.id, this.initBoxScore(p, homeTeam.triCode)));
    awayRoster.forEach(p => awayBox.set(p.id, this.initBoxScore(p, awayTeam.triCode)));

    const homeStats: SimTeamBoxScore = {
      teamId: homeTeam.id,
      triCode: homeTeam.triCode,
      fullName: homeTeam.fullName,
      goals: 0,
      shots: 0,
      hits: 0,
      blocks: 0,
      faceoffsWon: 0,
      faceoffsTotal: 0,
      powerPlays: 0,
      powerPlayGoals: 0,
      penaltyMinutes: 0,
      overallRating: homeRatings.overall,
      offenseRating: homeRatings.offense,
      defenseRating: homeRatings.defense,
      goalieRating: homeRatings.goalie
    };

    const awayStats: SimTeamBoxScore = {
      teamId: awayTeam.id,
      triCode: awayTeam.triCode,
      fullName: awayTeam.fullName,
      goals: 0,
      shots: 0,
      hits: 0,
      blocks: 0,
      faceoffsWon: 0,
      faceoffsTotal: 0,
      powerPlays: 0,
      powerPlayGoals: 0,
      penaltyMinutes: 0,
      overallRating: awayRatings.overall,
      offenseRating: awayRatings.offense,
      defenseRating: awayRatings.defense,
      goalieRating: awayRatings.goalie
    };

    const periodScores: SimPeriodScore[] = [];
    const events: SimEvent[] = [];

    // Power play state: number of events remaining on PP
    let ppTeam: 'home' | 'away' | null = null;
    let ppTicksLeft = 0;

    const simulatePeriodTick = (periodNum: number, periodLabel: string, clockSec: number, isOT: boolean) => {
      // Determine attacking team weighted by team offense/defense + home ice + power play
      let homePossessionWeight = 1.03 * (homeRatings.offense / Math.max(60, awayRatings.defense));
      let awayPossessionWeight = awayRatings.offense / Math.max(60, homeRatings.defense);

      if (ppTeam === 'home') homePossessionWeight *= 1.55;
      if (ppTeam === 'away') awayPossessionWeight *= 1.55;

      const isHomeAttacking = Math.random() < homePossessionWeight / (homePossessionWeight + awayPossessionWeight);

      const attTeam = isHomeAttacking ? homeStats : awayStats;
      const defTeam = isHomeAttacking ? awayStats : homeStats;
      const attSkaters = isHomeAttacking ? homeSkaters : awaySkaters;
      const defSkaters = isHomeAttacking ? awaySkaters : homeSkaters;
      const attBox = isHomeAttacking ? homeBox : awayBox;
      const defBox = isHomeAttacking ? awayBox : homeBox;
      const defGoalie = isHomeAttacking ? awayGoalie : homeGoalie;
      const defGoalieRating = isHomeAttacking ? awayGoalieRating : homeGoalieRating;
      const onPowerPlay = (isHomeAttacking && ppTeam === 'home') || (!isHomeAttacking && ppTeam === 'away');
      const shortHanded = (isHomeAttacking && ppTeam === 'away') || (!isHomeAttacking && ppTeam === 'home');

      if (!attSkaters.length || !defSkaters.length) return false;

      const clock = this.formatClock(clockSec);
      const roll = Math.random();

      // Faceoff (~18% of ticks)
      if (roll < 0.18) {
        const homeCenters = homeSkaters.filter(p => p.positionCode === 'C');
        const awayCenters = awaySkaters.filter(p => p.positionCode === 'C');
        const hF = this.weightedPick(homeCenters.length ? homeCenters : homeSkaters, p => this.getSkaterAttr(p, 'faceoffs'));
        const aF = this.weightedPick(awayCenters.length ? awayCenters : awaySkaters, p => this.getSkaterAttr(p, 'faceoffs'));
        const hRating = this.getSkaterAttr(hF, 'faceoffs') * 1.02;
        const aRating = this.getSkaterAttr(aF, 'faceoffs');
        const hWin = Math.random() < hRating / (hRating + aRating);

        homeStats.faceoffsTotal += 1;
        awayStats.faceoffsTotal += 1;
        const hRow = homeBox.get(hF.id)!;
        const aRow = awayBox.get(aF.id)!;
        hRow.faceoffsTaken += 1;
        aRow.faceoffsTaken += 1;
        if (hWin) {
          homeStats.faceoffsWon += 1;
          hRow.faceoffsWon += 1;
        } else {
          awayStats.faceoffsWon += 1;
          aRow.faceoffsWon += 1;
        }
        return false;
      }

      // Hit (~16% of ticks)
      if (roll < 0.34) {
        const hitter = this.weightedPick(defSkaters, p => this.getSkaterAttr(p, 'checking') + this.getSkaterAttr(p, 'strength'));
        defStatsIncHit(defTeam, defBox.get(hitter.id)!);
        return false;
      }

      // Penalty (~5% of ticks, only when not already on PP)
      if (roll < 0.39 && !ppTeam && !isOT) {
        const offender = this.weightedPick(defSkaters, p => 100 - this.getSkaterAttr(p, 'poise') + 25);
        defTeam.penaltyMinutes += 2;
        defBox.get(offender.id)!.pim += 2;
        attTeam.powerPlays += 1;
        ppTeam = isHomeAttacking ? 'home' : 'away';
        ppTicksLeft = 4;

        events.push({
          period: periodNum,
          periodLabel,
          clock,
          teamTriCode: defTeam.triCode,
          type: 'penalty',
          playerId: offender.id,
          playerName: offender.fullName,
          description: `${offender.fullName} (${defTeam.triCode}) called for a 2-min minor penalty. ${attTeam.triCode} to the power play.`
        });
        return false;
      }

      // Blocked shot (~12% of ticks)
      if (roll < 0.51) {
        const blocker = this.weightedPick(defSkaters, p => this.getSkaterAttr(p, 'defense') + this.getSkaterAttr(p, 'checking'));
        defTeam.blocks += 1;
        defBox.get(blocker.id)!.blocks += 1;
        return false;
      }

      // Shot on goal (~49% of ticks)
      const shooter = this.weightedPick(attSkaters, p =>
        this.getSkaterAttr(p, 'shooting') * 0.5 + this.getSkaterAttr(p, 'offense') * 0.5
      );
      const shooterRow = attBox.get(shooter.id)!;
      shooterRow.shots += 1;
      attTeam.shots += 1;

      const defGoalieRow = defGoalie ? defBox.get(defGoalie.id) : undefined;
      if (defGoalieRow) {
        defGoalieRow.shotsAgainst = (defGoalieRow.shotsAgainst ?? 0) + 1;
      }

      // Realistic NHL shooting percentage (~9.5% base, adjusted by shooter vs goalie & PP)
      const shotSkill = (this.getSkaterAttr(shooter, 'shooting') + this.getSkaterAttr(shooter, 'offense')) / 2;
      const skillDelta = (shotSkill - defGoalieRating) * 0.0022;
      let goalChance = (0.095 + skillDelta) * scoringMult;
      if (onPowerPlay) goalChance += 0.055;
      if (shortHanded) goalChance -= 0.025;
      if (isOT) goalChance += 0.04;
      goalChance = Math.max(0.03, Math.min(0.28, goalChance));

      if (Math.random() < goalChance) {
        attTeam.goals += 1;
        shooterRow.goals += 1;
        shooterRow.points += 1;
        if (!onPowerPlay && !shortHanded) {
          shooterRow.plusMinus += 1;
        }
        if (defGoalieRow) {
          defGoalieRow.goalsAgainst = (defGoalieRow.goalsAgainst ?? 0) + 1;
        }

        // Assists (primary ~85%, secondary ~60%)
        const otherSkaters = attSkaters.filter(p => p.id !== shooter.id);
        const assistNames: string[] = [];
        if (otherSkaters.length && Math.random() < 0.85) {
          const primary = this.weightedPick(otherSkaters, p => this.getSkaterAttr(p, 'passing') + this.getSkaterAttr(p, 'offense'));
          const pRow = attBox.get(primary.id)!;
          pRow.assists += 1;
          pRow.points += 1;
          if (!onPowerPlay && !shortHanded) pRow.plusMinus += 1;
          assistNames.push(primary.lastName || primary.fullName);

          const remaining = otherSkaters.filter(p => p.id !== primary.id);
          if (remaining.length && Math.random() < 0.6) {
            const secondary = this.weightedPick(remaining, p => this.getSkaterAttr(p, 'passing') + this.getSkaterAttr(p, 'defense'));
            const sRow = attBox.get(secondary.id)!;
            sRow.assists += 1;
            sRow.points += 1;
            if (!onPowerPlay && !shortHanded) sRow.plusMinus += 1;
            assistNames.push(secondary.lastName || secondary.fullName);
          }
        }

        if (onPowerPlay) {
          attTeam.powerPlayGoals += 1;
          ppTeam = null;
          ppTicksLeft = 0;
        }

        const assistText = assistNames.length ? ` (assists: ${assistNames.join(', ')})` : ' (unassisted)';
        const eventType = onPowerPlay
          ? 'powerplay-goal'
          : shortHanded
          ? 'shorthanded-goal'
          : 'goal';
        const tag = onPowerPlay ? ' [PPG]' : shortHanded ? ' [SHG]' : '';

        events.push({
          period: periodNum,
          periodLabel,
          clock,
          teamTriCode: attTeam.triCode,
          type: eventType,
          playerId: shooter.id,
          playerName: shooter.fullName,
          description: `GOAL! ${shooter.fullName} (${attTeam.triCode})${tag} scores${assistText}. [${homeTeam.triCode} ${homeStats.goals} - ${awayStats.goals} ${awayTeam.triCode}]`
        });

        return true;
      } else {
        if (defGoalieRow) {
          defGoalieRow.saves = (defGoalieRow.saves ?? 0) + 1;
        }
      }

      if (ppTicksLeft > 0) {
        ppTicksLeft -= 1;
        if (ppTicksLeft === 0) ppTeam = null;
      }

      return false;
    };

    const defStatsIncHit = (team: SimTeamBoxScore, row: SimPlayerBoxScore) => {
      team.hits += 1;
      row.hits += 1;
    };

    // Regulation: 3 periods
    for (let p = 1; p <= 3; p++) {
      const startHomeG = homeStats.goals;
      const startAwayG = awayStats.goals;
      const startHomeS = homeStats.shots;
      const startAwayS = awayStats.shots;
      const ticks = 40;

      for (let t = 0; t < ticks; t++) {
        const clockSec = Math.round(((ticks - t) / ticks) * 1200);
        simulatePeriodTick(p, `P${p}`, clockSec, false);
      }

      periodScores.push({
        period: `P${p}`,
        homeGoals: homeStats.goals - startHomeG,
        awayGoals: awayStats.goals - startAwayG,
        homeShots: homeStats.shots - startHomeS,
        awayShots: awayStats.shots - startAwayS
      });
    }

    // Overtime (3v3 sudden death)
    let wentToOvertime = false;
    let wentToShootout = false;
    if (homeStats.goals === awayStats.goals) {
      wentToOvertime = true;
      ppTeam = null;
      ppTicksLeft = 0;
      const startHomeG = homeStats.goals;
      const startAwayG = awayStats.goals;
      const startHomeS = homeStats.shots;
      const startAwayS = awayStats.shots;
      const otTicks = 12;

      for (let t = 0; t < otTicks; t++) {
        const clockSec = Math.round(((otTicks - t) / otTicks) * 300);
        const scored = simulatePeriodTick(4, 'OT', clockSec, true);
        if (scored) break;
      }

      periodScores.push({
        period: 'OT',
        homeGoals: homeStats.goals - startHomeG,
        awayGoals: homeStats.goals - startAwayG,
        homeShots: homeStats.shots - startHomeS,
        awayShots: awayStats.shots - startAwayS
      });
    }

    // Shootout if still tied
    if (homeStats.goals === awayStats.goals) {
      wentToShootout = true;
      let soHome = 0;
      let soAway = 0;
      const homeShooters = [...homeSkaters].sort((a, b) => this.getSkaterAttr(b, 'shooting') - this.getSkaterAttr(a, 'shooting')).slice(0, 5);
      const awayShooters = [...awaySkaters].sort((a, b) => this.getSkaterAttr(b, 'shooting') - this.getSkaterAttr(a, 'shooting')).slice(0, 5);

      for (let r = 0; r < 10; r++) {
        const hS = homeShooters[r % homeShooters.length];
        const aS = awayShooters[r % awayShooters.length];
        const hProb = 0.30 + (this.getSkaterAttr(hS, 'shooting') - awayGoalieRating) * 0.005;
        const aProb = 0.30 + (this.getSkaterAttr(aS, 'shooting') - homeGoalieRating) * 0.005;
        if (Math.random() < hProb) soHome++;
        if (Math.random() < aProb) soAway++;
        if (r >= 2 && soHome !== soAway) break;
      }

      if (soHome === soAway) {
        if (Math.random() < 0.5) soHome++;
        else soAway++;
      }

      const soWinner = soHome > soAway ? homeTeam.triCode : awayTeam.triCode;
      if (soHome > soAway) homeStats.goals += 1;
      else awayStats.goals += 1;

      periodScores.push({
        period: 'SO',
        homeGoals: soHome > soAway ? 1 : 0,
        awayGoals: soAway > soHome ? 1 : 0,
        homeShots: 0,
        awayShots: 0
      });

      events.push({
        period: 5,
        periodLabel: 'SO',
        clock: '0:00',
        teamTriCode: soWinner,
        type: 'shootout-goal',
        description: `${soWinner} wins in a shootout (${soHome}-${soAway})!`
      });
    }

    // Finalize goalie save percentages
    const finalize = (map: Map<number, SimPlayerBoxScore>) =>
      Array.from(map.values()).map(row => {
        if (row.positionCode === 'G' && row.shotsAgainst && row.shotsAgainst > 0) {
          row.savePct = Number(((row.saves ?? 0) / row.shotsAgainst).toFixed(3));
        }
        return row;
      });

    const homePlayers = finalize(homeBox);
    const awayPlayers = finalize(awayBox);

    // 3 Stars of the Game
    const winnerTriCode = homeStats.goals > awayStats.goals ? homeTeam.triCode : awayTeam.triCode;
    const allPlayers = [...homePlayers, ...awayPlayers];
    const scoreStar = (p: SimPlayerBoxScore): number => {
      const teamBonus = p.teamTriCode === winnerTriCode ? 1.5 : 0;
      if (p.positionCode === 'G') {
        const sa = p.shotsAgainst ?? 0;
        const ga = p.goalsAgainst ?? 0;
        if (sa === 0) return -1;
        return (sa / 12) + ((p.savePct ?? 0) - 0.88) * 30 - ga * 0.4 + teamBonus;
      }
      return p.goals * 2.4 + p.assists * 1.4 + p.shots * 0.15 + p.hits * 0.1 + teamBonus;
    };

    const stars: SimStar[] = allPlayers
      .filter(p => (p.positionCode === 'G' ? (p.shotsAgainst ?? 0) > 0 : true))
      .sort((a, b) => scoreStar(b) - scoreStar(a))
      .slice(0, 3)
      .map((p, idx) => ({
        rank: (idx + 1) as 1 | 2 | 3,
        playerId: p.playerId,
        fullName: p.fullName,
        teamTriCode: p.teamTriCode,
        positionCode: p.positionCode,
        summary:
          p.positionCode === 'G'
            ? `${p.saves}/${p.shotsAgainst} SV (${((p.savePct ?? 0) * 100).toFixed(1)}%)`
            : `${p.goals}G, ${p.assists}A, ${p.shots} SOG`
      }));

    return {
      franchiseId,
      playedAt: new Date().toISOString(),
      homeTeam: homeStats,
      awayTeam: awayStats,
      winnerTriCode,
      wentToOvertime,
      wentToShootout,
      periodScores,
      homePlayers,
      awayPlayers,
      stars,
      events
    };
  }
}
