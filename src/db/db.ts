import Dexie, { Table } from 'dexie';
import * as dataModel from '../app/models/models';

export class HockeyEngineDB extends Dexie {
  players!: Table<dataModel.Player, number>;
  teams!: Table<dataModel.Team, number>;
  coaches!: Table<dataModel.Coach, number>;
  divisions!: Table<dataModel.Division, number>;
  seasonStats!: Table<dataModel.SeasonStats & { id?: number }, number>;
  franchises!: Table<dataModel.Franchise, number>;
  games!: Table<dataModel.SimulatedGame, number>;

  constructor() {
    super('HockeyEngine');

    this.version(1).stores({
      players: 'id,teamId,firstName,lastName,positionCode',
      teams: 'id,franchiseId,fullName,triCode',
      seasonStats: 'playerId',
      coaches: 'id,lastName',
      leagues: 'id,name',
      divisions: 'id'
    });

    // v2: Drop old seasonStats store before recreating with new primary key (Dexie cannot alter PK in place)
    this.version(2).stores({
      players: 'id,teamId,firstName,lastName,fullName,positionCode',
      teams: 'id,franchiseId,fullName,triCode',
      seasonStats: null,
      coaches: 'id,lastName',
      leagues: 'id,name',
      divisions: 'id',
      franchises: '++id,teamId,teamTriCode,createdAt',
      games: '++id,franchiseId,playedAt'
    });

    // v3: Recreate seasonStats with auto-increment primary key so multiple seasons per player persist
    this.version(3).stores({
      players: 'id,teamId,firstName,lastName,fullName,positionCode',
      teams: 'id,franchiseId,fullName,triCode',
      seasonStats: '++id,playerId,[playerId+season+gameTypeId]',
      coaches: 'id,lastName',
      leagues: 'id,name',
      divisions: 'id',
      franchises: '++id,teamId,teamTriCode,createdAt',
      games: '++id,franchiseId,playedAt'
    });
  }
}
