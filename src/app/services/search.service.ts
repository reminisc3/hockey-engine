import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { DatabaseService } from './database.service'

export interface SearchResult {
  title: string;
  data: any;
}

@Injectable({
  providedIn: 'root'
})
export class SearchService {

  searchResults$ = new Subject<SearchResult[]>();
  private searchResults: SearchResult[] = [];

  constructor(private dbService: DatabaseService) { }

  search(query: string) {

    query = (query || '').trim().toLowerCase();

    if (!query) {
      this.searchResults$.next([]);
      return;
    }

    this.searchResults = [];

    let db = this.dbService.getDatabase();

    Promise.all([

      db.teams.filter(team => {
        return (team.fullName?.toLowerCase().indexOf(query) >= 0);
      }).toArray(),

      db.players.filter(player => {
        const playerName = player.firstName + ' ' + player.lastName;
        return (playerName.toLowerCase().indexOf(query) >= 0);
      }).toArray()],

    ).then(result => {

      this.searchResults$.next(result.flat().map((x: any) => {
        return {
          title: x.fullName || (x.firstName + ' ' + x.lastName),
          data: x
        };
      }));

    });

  }

}
