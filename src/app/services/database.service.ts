import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, firstValueFrom, of } from 'rxjs';
import { liveQuery } from 'dexie';
import { NhlApiService } from './nhl-api.service';
import { HockeyEngineDB } from '../../db/db';
import * as dataModel from '../models/models';
import { environment } from 'src/environments/environment';
import { PlayerAttributes } from '../models/player-attributes';
import { GoalieAttributes } from '../models/goalie-attributes';

export interface SeedProgress {
  stage: 'idle' | 'teams' | 'rosters' | 'done' | 'error';
  completedTeams: number;
  totalTeams: number;
  currentTeam?: string;
  playersImported: number;
  message?: string;
}

export interface BackupPayload {
  format: 'hockey-engine-seed-v1';
  exportedAt: string;
  teams: dataModel.Team[];
  players: dataModel.Player[];
  franchises?: dataModel.Franchise[];
  games?: dataModel.SimulatedGame[];
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private db!: HockeyEngineDB;
  private initPromise: Promise<void> | null = null;
  private exportImportLoaded = false;

  teams$ = this.isBrowser
    ? liveQuery<dataModel.Team[]>(() => this.db.teams.orderBy('fullName').toArray())
    : of([] as dataModel.Team[]);
  franchises$ = this.isBrowser
    ? liveQuery<dataModel.Franchise[]>(() => this.db.franchises.orderBy('createdAt').reverse().toArray())
    : of([] as dataModel.Franchise[]);
  seedProgress$ = new BehaviorSubject<SeedProgress>({
    stage: 'idle',
    completedTeams: 0,
    totalTeams: 0,
    playersImported: 0
  });

  constructor(private http: HttpClient, private nhlService: NhlApiService) {
    if (this.isBrowser) {
      this.db = new HockeyEngineDB();
      this.ensureInitialized();
    }
  }

  private async ensureExportImport(): Promise<void> {
    if (!this.isBrowser || this.exportImportLoaded) return;
    await import('dexie-export-import');
    this.exportImportLoaded = true;
  }

  ensureInitialized(): Promise<void> {
    if (!this.isBrowser) {
      return Promise.resolve();
    }
    if (!this.initPromise) {
      this.initPromise = this.seedDefaultDataIfEmpty().catch(err => {
        console.warn('Default seed initialization failed:', err);
      });
    }
    return this.initPromise;
  }

  private progressIOCallback = ({ totalRows, completedRows }: { totalRows?: number; completedRows: number }): boolean => {
    console.debug(`DB I/O Progress: ${completedRows}/${totalRows ?? '?'}`);
    return true;
  };

  /** Exports the full Dexie database as a JSON Blob (compatible with dexie-export-import). */
  async export(): Promise<Blob> {
    await this.ensureExportImport();
    return this.db.export({ prettyJson: true, progressCallback: this.progressIOCallback });
  }

  /** Exports a portable JSON seed file containing teams, players, ratings, franchises, and games. */
  async exportPortableJson(): Promise<Blob> {
    const [teams, players, franchises, games] = await Promise.all([
      this.db.teams.toArray(),
      this.db.players.toArray(),
      this.db.franchises.toArray(),
      this.db.games.toArray()
    ]);

    const payload: BackupPayload = {
      format: 'hockey-engine-seed-v1',
      exportedAt: new Date().toISOString(),
      teams,
      players,
      franchises,
      games
    };

    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  }

  /** Triggers a browser download of the database backup JSON file. */
  async downloadBackup(portable = true): Promise<void> {
    const blob = portable ? await this.exportPortableJson() : await this.export();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = portable
      ? `hockey-engine-seed-${dateStamp}.json`
      : `hockey-engine-dexie-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }

  /** Imports either a portable seed JSON or a native dexie-export-import JSON file. */
  async import(file: File): Promise<{ teams: number; players: number }> {
    const text = await file.text();
    const parsed = JSON.parse(text);

    if (parsed?.format === 'hockey-engine-seed-v1') {
      return this.importPortablePayload(parsed as BackupPayload);
    }

    // Native dexie-export-import format
    await this.ensureExportImport();
    await this.db.delete();
    this.db = (await HockeyEngineDB.import(file, {
      progressCallback: this.progressIOCallback
    })) as HockeyEngineDB;

    const [teams, players] = await Promise.all([this.db.teams.count(), this.db.players.count()]);
    return { teams, players };
  }

  async importPortablePayload(payload: BackupPayload, clearExisting = false): Promise<{ teams: number; players: number }> {
    if (clearExisting) {
      await Promise.all([
        this.db.teams.clear(),
        this.db.players.clear()
      ]);
    }
    if (payload.teams?.length) {
      await this.db.teams.bulkPut(payload.teams);
    }
    if (payload.players?.length) {
      await this.db.players.bulkPut(payload.players);
    }
    if (payload.franchises?.length) {
      await this.db.franchises.bulkPut(payload.franchises);
    }
    if (payload.games?.length) {
      await this.db.games.bulkPut(payload.games);
    }
    return {
      teams: payload.teams?.length ?? 0,
      players: payload.players?.length ?? 0
    };
  }

  /** Loads the bundled offline seed dataset if IndexedDB is currently empty. */
  async seedDefaultDataIfEmpty(): Promise<void> {
    const [teamCount, playerCount] = await Promise.all([
      this.db.teams.count(),
      this.db.players.count()
    ]);

    if (teamCount > 0 && playerCount > 0) {
      return;
    }

    const payload = await firstValueFrom(
      this.http.get<BackupPayload>('/assets/database/seed-data.json')
    );

    if (payload?.teams?.length) {
      await this.importPortablePayload(payload, false);
    }
  }

  /** Re-seeds from the bundled offline seed-data.json (replacing teams & players). */
  async restoreBundledSeed(): Promise<{ teams: number; players: number }> {
    const payload = await firstValueFrom(
      this.http.get<BackupPayload>('/assets/database/seed-data.json')
    );
    return this.importPortablePayload(payload, true);
  }

  getDatabase(): HockeyEngineDB {
    return this.db;
  }

  /** Generates deterministic, realistic baseline ratings (60-97) using NHL season totals when available. */
  generateBaselineRatings(
    player: Partial<dataModel.Player>,
    seasonTotals: any[] = []
  ): PlayerAttributes | GoalieAttributes {
    const isGoalie = player.positionCode === 'G';
    const nhlSeasons = (seasonTotals || [])
      .filter(s => s?.leagueAbbrev === 'NHL' && s?.gameTypeId === 2)
      .sort((a, b) => (b.season || 0) - (a.season || 0));

    const recent = nhlSeasons[0];
    const clamp = (v: number, min = 55, max = 97) => Math.max(min, Math.min(max, Math.round(v)));

    // Simple deterministic jitter from player id so ratings feel varied yet reproducible
    const seed = ((player.id || 1) * 2654435761) % 100;
    const jitter = (offset: number) => ((seed + offset * 17) % 9) - 4;

    if (isGoalie) {
      const attrs = new GoalieAttributes();
      let base = 76;
      if (recent?.gamesPlayed >= 10) {
        const savePct = recent.savePctg ?? 0.900;
        const gaa = recent.goalsAgainstAvg ?? 3.0;
        base = 76 + (savePct - 0.900) * 420 + (3.0 - gaa) * 5;
      }
      const overall = clamp(base, 65, 95);
      attrs.overall = overall;
      attrs.reflexes = clamp(overall + jitter(1));
      attrs.glove = clamp(overall + jitter(2));
      attrs.blocker = clamp(overall + jitter(3));
      attrs.angles = clamp(overall + jitter(4));
      attrs.vision = clamp(overall + jitter(5));
      attrs.fiveHole = clamp(overall + jitter(6));
      attrs.breakaway = clamp(overall + jitter(7));
      attrs.agility = clamp(overall + jitter(8));
      attrs.speed = clamp(overall + jitter(9));
      attrs.aggressiveness = clamp(overall - 2 + jitter(10));
      attrs.passing = clamp(overall - 6 + jitter(11));
      attrs.stickHandling = clamp(overall - 5 + jitter(12));
      attrs.durability = clamp(overall + 1 + jitter(13));
      attrs.poise = clamp(overall + jitter(14));
      attrs.potential = clamp(overall + 4);
      attrs.motivation = clamp(80 + jitter(15));
      return attrs;
    }

    const attrs = new PlayerAttributes();
    const gp = recent?.gamesPlayed ?? 0;
    const ptsPerGame = gp >= 5 ? (recent.points || 0) / gp : 0.35;
    const goalsPerGame = gp >= 5 ? (recent.goals || 0) / gp : 0.12;
    const isDefense = player.positionCode === 'D';

    let base = isDefense ? 75 + ptsPerGame * 18 : 74 + ptsPerGame * 20;
    if (player.draftDetails?.overallPick && player.draftDetails.overallPick <= 5) {
      base += 3;
    }
    const overall = clamp(base, 64, 97);

    attrs.overall = overall;
    attrs.offense = clamp(isDefense ? overall - 4 + ptsPerGame * 12 : overall + 2 + ptsPerGame * 6);
    attrs.defense = clamp(isDefense ? overall + 4 + jitter(1) : overall - 3 + jitter(1));
    attrs.shooting = clamp((isDefense ? overall - 4 : overall + 1) + goalsPerGame * 18 + jitter(2));
    attrs.passing = clamp(overall + ptsPerGame * 8 + jitter(3));
    attrs.speed = clamp(overall + jitter(4));
    attrs.agility = clamp(overall + jitter(5));
    attrs.stickHandling = clamp((isDefense ? overall - 4 : overall + 1) + jitter(6));
    attrs.strength = clamp((isDefense ? overall + 3 : overall - 1) + jitter(7));
    attrs.checking = clamp((isDefense ? overall + 4 : overall - 4) + jitter(8));
    attrs.faceoffs = clamp(player.positionCode === 'C' ? overall + jitter(9) : 55 + jitter(9), 45, 95);
    attrs.durability = clamp(overall + 2 + jitter(10));
    attrs.fighting = clamp(isDefense ? 70 + jitter(11) : 60 + jitter(11), 45, 92);
    attrs.poise = clamp(overall + jitter(12));
    attrs.potential = clamp(overall + (player.rookie ? 10 : 3));
    attrs.motivation = clamp(82 + jitter(13));
    return attrs;
  }

  private normalizeLocalizedField(value: any): any {
    if (value && typeof value === 'object' && 'default' in value) {
      return value.default ?? '';
    }
    return value;
  }

  async seedTeams(): Promise<dataModel.Team[]> {
    const apiTeams = await firstValueFrom(this.nhlService.getTeams());
    const allowedIds = new Set(environment.currentTeams.map(t => t.id));
    const allowedTriCodes = new Set(environment.currentTeams.map(t => t.triCode));

    const filtered = apiTeams
      .filter(t => allowedIds.has(t.id) || allowedTriCodes.has(t.triCode))
      .map(t => ({
        ...t,
        abbreviation: t.triCode || t.abbreviation,
        name: t.fullName || t.name
      }) as dataModel.Team);

    if (filtered.length > 0) {
      await this.db.teams.bulkPut(filtered);
    }
    return filtered;
  }

  async seedTeamPlayers(triCode: string, teamNumericId?: number): Promise<dataModel.Player[]> {
    const rawRoster = await firstValueFrom(this.nhlService.getRoster(triCode));
    if (!rawRoster.length) {
      return [];
    }

    const existingList = await this.db.players.where('teamId').equals(triCode).toArray();
    const existingMap = new Map(existingList.map(p => [p.id, p]));
    const positionCodeMap: Record<string, string> = { L: 'LW', R: 'RW' };

    const players: dataModel.Player[] = rawRoster.map(raw => {
      const normalized: any = { ...raw };
      Object.keys(normalized).forEach(key => {
        normalized[key] = this.normalizeLocalizedField(normalized[key]);
      });

      const pos = positionCodeMap[normalized.positionCode] || normalized.positionCode || 'C';
      normalized.positionCode = pos;
      normalized.teamId = triCode;
      normalized.fullName = `${normalized.firstName || ''} ${normalized.lastName || ''}`.trim();
      normalized.primaryNumber = normalized.sweaterNumber;
      normalized.height = normalized.heightInInches
        ? `${Math.floor(normalized.heightInInches / 12)}'${normalized.heightInInches % 12}"`
        : '';

      const existing = existingMap.get(normalized.id);
      if (existing?.attributes) {
        normalized.attributes = existing.attributes;
      } else {
        normalized.attributes = this.generateBaselineRatings(normalized);
      }

      return normalized as dataModel.Player;
    });

    // Fetch enriched landing details in small parallel batches to be polite to the NHL API
    const batchSize = 5;
    for (let i = 0; i < players.length; i += batchSize) {
      const batch = players.slice(i, i + batchSize);
      const responses = await Promise.all(
        batch.map(p => firstValueFrom(this.nhlService.getPlayer(p.id)))
      );

      responses.forEach((resp: any, idx) => {
        if (!resp) return;
        const target = batch[idx];
        target.draftDetails = resp.draftDetails || target.draftDetails || undefined;

        if (Array.isArray(resp.seasonTotals) && resp.seasonTotals.length > 0) {
          const statsRows = resp.seasonTotals.map((stat: any) => ({
            ...stat,
            playerId: target.id,
            teamName: this.normalizeLocalizedField(stat.teamName)
          }));
          this.db.seasonStats.bulkPut(statsRows).catch(() => {});

          if (!existingMap.get(target.id)?.attributes) {
            target.attributes = this.generateBaselineRatings(target, statsRows);
          }
        }
      });
    }

    await this.db.players.bulkPut(players);
    return players;
  }

  async seedAll(): Promise<{ teams: number; players: number }> {
    const activeTeams = environment.currentTeams;
    let totalPlayers = 0;

    this.seedProgress$.next({
      stage: 'teams',
      completedTeams: 0,
      totalTeams: activeTeams.length,
      playersImported: 0,
      message: 'Fetching NHL teams...'
    });

    try {
      const teams = await this.seedTeams();

      for (let i = 0; i < activeTeams.length; i++) {
        const meta = activeTeams[i];
        this.seedProgress$.next({
          stage: 'rosters',
          completedTeams: i,
          totalTeams: activeTeams.length,
          currentTeam: meta.triCode,
          playersImported: totalPlayers,
          message: `Importing ${meta.triCode} roster (${i + 1}/${activeTeams.length})...`
        });

        try {
          const imported = await this.seedTeamPlayers(meta.triCode, meta.id);
          totalPlayers += imported.length;
        } catch (err) {
          console.warn(`Failed to import roster for ${meta.triCode}:`, err);
        }
      }

      this.seedProgress$.next({
        stage: 'done',
        completedTeams: activeTeams.length,
        totalTeams: activeTeams.length,
        playersImported: totalPlayers,
        message: `Imported ${teams.length} teams and ${totalPlayers} players.`
      });

      return { teams: teams.length, players: totalPlayers };
    } catch (err: any) {
      this.seedProgress$.next({
        stage: 'error',
        completedTeams: 0,
        totalTeams: activeTeams.length,
        playersImported: totalPlayers,
        message: err?.message || 'Failed to sync with NHL API. Are you online?'
      });
      throw err;
    }
  }

  async getTeams(): Promise<dataModel.Team[]> {
    if (!this.isBrowser) return [];
    await this.ensureInitialized();
    const all = await this.db.teams.orderBy('fullName').toArray();
    if (all.length > 0) return all;
    return [];
  }

  async getTeam(teamIdOrTriCode: number | string): Promise<dataModel.Team | undefined> {
    if (!this.isBrowser) return undefined;
    await this.ensureInitialized();
    if (typeof teamIdOrTriCode === 'number' || !isNaN(+teamIdOrTriCode)) {
      return this.db.teams.where('id').equals(+teamIdOrTriCode).first();
    }
    return this.db.teams.where('triCode').equals(teamIdOrTriCode.toUpperCase()).first();
  }

  async getRoster(teamIdOrTriCode: number | string): Promise<dataModel.Player[]> {
    if (!this.isBrowser) return [];
    await this.ensureInitialized();
    if (typeof teamIdOrTriCode === 'number' || !isNaN(+teamIdOrTriCode)) {
      const team = await this.db.teams.where('id').equals(+teamIdOrTriCode).first();
      if (!team) return [];
      return this.getRoster(team.triCode);
    }
    return this.db.players.where('teamId').equals(teamIdOrTriCode.toUpperCase()).sortBy('lastName');
  }

  async getPlayer(playerId: number | string): Promise<dataModel.Player | undefined> {
    if (!this.isBrowser) return undefined;
    await this.ensureInitialized();
    return this.db.players.where('id').equals(+playerId).first();
  }

  async getPlayerSeasonStats(playerId: number | string): Promise<dataModel.SeasonStats[]> {
    if (!this.isBrowser) return [];
    await this.ensureInitialized();
    const rows = await this.db.seasonStats.where('playerId').equals(+playerId).toArray();
    return rows.sort((a, b) => (b.season || 0) - (a.season || 0));
  }

  async getPlayers(): Promise<dataModel.Player[]> {
    if (!this.isBrowser) return [];
    await this.ensureInitialized();
    return this.db.players.toArray();
  }

  async updatePlayer(player: dataModel.Player): Promise<number> {
    return this.db.players.put(player);
  }

  // --- Franchise CRUD ---
  async getFranchises(): Promise<dataModel.Franchise[]> {
    if (!this.isBrowser) return [];
    await this.ensureInitialized();
    return this.db.franchises.orderBy('createdAt').reverse().toArray();
  }

  async getFranchise(id: number): Promise<dataModel.Franchise | undefined> {
    if (!this.isBrowser) return undefined;
    await this.ensureInitialized();
    return this.db.franchises.get(id);
  }

  async createFranchise(
    franchise: Omit<dataModel.Franchise, 'id' | 'createdAt' | 'updatedAt' | 'record' | 'gamesPlayed'>
  ): Promise<number> {
    const now = new Date().toISOString();
    return this.db.franchises.add({
      ...franchise,
      createdAt: now,
      updatedAt: now,
      gamesPlayed: 0,
      record: { wins: 0, losses: 0, otLosses: 0, points: 0, goalsFor: 0, goalsAgainst: 0 }
    });
  }

  async updateFranchise(franchise: dataModel.Franchise): Promise<number> {
    franchise.updatedAt = new Date().toISOString();
    return this.db.franchises.put(franchise);
  }

  async deleteFranchise(id: number): Promise<void> {
    await this.db.franchises.delete(id);
  }

  // --- Simulated Games CRUD ---
  async saveGame(game: dataModel.SimulatedGame, skipFranchiseRecordUpdate = false): Promise<number> {
    const id = await this.db.games.add(game);

    // Update franchise record if this game belongs to a franchise (unless managed externally)
    if (game.franchiseId && !skipFranchiseRecordUpdate) {
      const franchise = await this.db.franchises.get(game.franchiseId);
      if (franchise) {
        const isHome = game.homeTeam.triCode === franchise.teamTriCode;
        const isAway = game.awayTeam.triCode === franchise.teamTriCode;
        if (isHome || isAway) {
          const gf = isHome ? game.homeTeam.goals : game.awayTeam.goals;
          const ga = isHome ? game.awayTeam.goals : game.homeTeam.goals;
          const won = game.winnerTriCode === franchise.teamTriCode;
          franchise.gamesPlayed += 1;
          franchise.record.goalsFor += gf;
          franchise.record.goalsAgainst += ga;
          if (won) {
            franchise.record.wins += 1;
            franchise.record.points += 2;
          } else if (game.wentToOvertime || game.wentToShootout) {
            franchise.record.otLosses += 1;
            franchise.record.points += 1;
          } else {
            franchise.record.losses += 1;
          }
          await this.updateFranchise(franchise);
        }
      }
    }

    return id;
  }

  async getGames(franchiseId?: number): Promise<dataModel.SimulatedGame[]> {
    if (!this.isBrowser) return [];
    await this.ensureInitialized();
    if (franchiseId) {
      return this.db.games.where('franchiseId').equals(franchiseId).reverse().sortBy('playedAt');
    }
    return this.db.games.orderBy('playedAt').reverse().toArray();
  }

  async getStatsSummary(): Promise<{ teams: number; players: number; franchises: number; games: number }> {
    if (!this.isBrowser) return { teams: 0, players: 0, franchises: 0, games: 0 };
    await this.ensureInitialized();
    const [teams, players, franchises, games] = await Promise.all([
      this.db.teams.count(),
      this.db.players.count(),
      this.db.franchises.count(),
      this.db.games.count()
    ]);
    return { teams, players, franchises, games };
  }
}
