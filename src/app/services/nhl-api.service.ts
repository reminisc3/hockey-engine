import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Team } from '../models/team';
import { Player } from '../models/player';
import { Division } from '../models/division';

export interface LiveGameScore {
  id: number;
  gameState: string;
  startTimeUTC: string;
  period?: number;
  clock?: string;
  awayTeam: {
    id: number;
    abbrev: string;
    name: string;
    score?: number;
    sog?: number;
    logo?: string;
  };
  homeTeam: {
    id: number;
    abbrev: string;
    name: string;
    score?: number;
    sog?: number;
    logo?: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class NhlApiService {
  private readonly apiUrl = '/api/nhl';
  private readonly apiWebUrl = '/api-web/nhl';

  constructor(private http: HttpClient) {}

  /** Returns the current NHL season slug, e.g. "20252026" */
  getCurrentSeason(): string {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth(); // 0-indexed; NHL season starts in October (9)
    const startYear = month >= 9 ? year : year - 1;
    return `${startYear}${startYear + 1}`;
  }

  getTeams(): Observable<Team[]> {
    return this.http
      .get<{ data: Team[] }>(`${this.apiUrl}/stats/rest/en/team`)
      .pipe(map(res => res?.data || []));
  }

  getFranchises(): Observable<Team[]> {
    return this.http
      .get<{ data: Team[] }>(`${this.apiUrl}/stats/rest/en/franchise`)
      .pipe(map(res => res?.data || []));
  }

  getTeam(id: number | string): Observable<Team> {
    return this.http.get<Team>(`${this.apiUrl}/team/${id}`);
  }

  getRoster(teamTriCode: string, season?: string): Observable<Player[]> {
    const targetSeason = season || this.getCurrentSeason();
    return this.http
      .get<{ forwards?: any[]; defensemen?: any[]; goalies?: any[] }>(
        `${this.apiWebUrl}/roster/${teamTriCode}/${targetSeason}`
      )
      .pipe(
        map(data =>
          [
            ...(data?.forwards || []),
            ...(data?.defensemen || []),
            ...(data?.goalies || [])
          ] as Player[]
        ),
        catchError(() =>
          this.http
            .get<{ forwards?: any[]; defensemen?: any[]; goalies?: any[] }>(
              `${this.apiWebUrl}/roster/${teamTriCode}/current`
            )
            .pipe(
              map(data =>
                [
                  ...(data?.forwards || []),
                  ...(data?.defensemen || []),
                  ...(data?.goalies || [])
                ] as Player[]
              )
            )
        )
      );
  }

  getPlayer(personId: number | string): Observable<Player | null> {
    return this.http
      .get<Player>(`${this.apiWebUrl}/player/${personId}/landing`)
      .pipe(catchError(() => of(null)));
  }

  getDivisions(): Observable<Division[]> {
    return this.http
      .get<Division[]>(`${this.apiUrl}/divisions`)
      .pipe(catchError(() => of([])));
  }

  getStandingsNow(): Observable<any[]> {
    return this.http
      .get<{ standings?: any[] }>(`${this.apiWebUrl}/standings/now`)
      .pipe(
        map(res => res?.standings || []),
        catchError(() => of([]))
      );
  }

  getLiveScores(): Observable<LiveGameScore[]> {
    return this.http
      .get<{ games?: any[] }>(`${this.apiWebUrl}/score/now`)
      .pipe(
        map(res =>
          (res?.games || []).map(g => ({
            id: g.id,
            gameState: g.gameState || 'FUT',
            startTimeUTC: g.startTimeUTC || '',
            period: g.periodDescriptor?.number,
            clock: g.clock?.timeRemaining,
            awayTeam: {
              id: g.awayTeam?.id,
              abbrev: g.awayTeam?.abbrev || '',
              name: g.awayTeam?.name?.default || g.awayTeam?.abbrev || '',
              score: g.awayTeam?.score,
              sog: g.awayTeam?.sog,
              logo: g.awayTeam?.logo
            },
            homeTeam: {
              id: g.homeTeam?.id,
              abbrev: g.homeTeam?.abbrev || '',
              name: g.homeTeam?.name?.default || g.homeTeam?.abbrev || '',
              score: g.homeTeam?.score,
              sog: g.homeTeam?.sog,
              logo: g.homeTeam?.logo
            }
          }))
        ),
        catchError(() => of([]))
      );
  }
}
