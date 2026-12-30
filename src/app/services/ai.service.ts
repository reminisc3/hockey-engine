import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DatabaseService } from './database.service';
import { GameService } from './game.service';
import { Player } from '../models/player';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  toolUsed?: string;
  source?: 'ssr-llm' | 'local-mcp';
}

@Injectable({
  providedIn: 'root'
})
export class AiService {
  /** Optional SSR endpoint for LLM + MCP tools when @angular/ssr server is enabled */
  private readonly ssrChatEndpoint = '/api/chat';

  constructor(
    private http: HttpClient,
    private db: DatabaseService,
    private gameService: GameService
  ) {}

  async sendMessage(userPrompt: string, history: ChatMessage[]): Promise<ChatMessage> {
    const prompt = userPrompt.trim();

    // Try SSR LLM endpoint first only if explicitly enabled / reachable
    if (typeof window !== 'undefined' && (window as any).__HOCKEY_ENGINE_SSR_CHAT__) {
      try {
        const res = await firstValueFrom(
          this.http.post<{ reply: string; toolUsed?: string }>(this.ssrChatEndpoint, {
            message: prompt,
            history: history.slice(-6).map(m => ({ role: m.role, content: m.text }))
          })
        );
        if (res?.reply) {
          return {
            id: crypto.randomUUID(),
            role: 'assistant',
            text: res.reply,
            toolUsed: res.toolUsed,
            source: 'ssr-llm',
            timestamp: new Date()
          };
        }
      } catch {
        // Gracefully fall back to local offline MCP tools
      }
    }

    const { text, toolUsed } = await this.runLocalMcpAssistant(prompt);
    return {
      id: crypto.randomUUID(),
      role: 'assistant',
      text,
      toolUsed,
      source: 'local-mcp',
      timestamp: new Date()
    };
  }

  /**
   * Local offline MCP-style tool router querying Dexie directly.
   * Mirrors the tool schemas you can expose on an SSR MCP server later.
   */
  private async runLocalMcpAssistant(prompt: string): Promise<{ text: string; toolUsed: string }> {
    const q = prompt.toLowerCase();
    const [teams, players, games, franchises] = await Promise.all([
      this.db.getTeams(),
      this.db.getPlayers(),
      this.db.getGames(),
      this.db.getFranchises()
    ]);

    // Tool: compare_teams (e.g. "Compare PHI vs EDM")
    if (q.includes('compare') || q.includes(' vs ')) {
      const matched = teams.filter(
        t =>
          q.includes(t.triCode.toLowerCase()) ||
          q.includes(t.teamName.toLowerCase()) ||
          q.includes(t.fullName.toLowerCase())
      );
      if (matched.length >= 2) {
        const [a, b] = matched;
        const [ra, rb] = await Promise.all([
          this.db.getRoster(a.triCode),
          this.db.getRoster(b.triCode)
        ]);
        const sumA = this.gameService.computeTeamRatings(ra);
        const sumB = this.gameService.computeTeamRatings(rb);
        const edge = sumA.overall > sumB.overall ? a.fullName : sumB.overall > sumA.overall ? b.fullName : 'Even matchup';
        return {
          toolUsed: 'compare_teams',
          text:
            `${a.triCode} (${a.fullName}) vs ${b.triCode} (${b.fullName}):\n` +
            `• Overall: ${sumA.overall} vs ${sumB.overall}\n` +
            `• Offense: ${sumA.offense} vs ${sumB.offense}\n` +
            `• Defense: ${sumA.defense} vs ${sumB.defense}\n` +
            `• Goalie: ${sumA.goalie} vs ${sumB.goalie}\n` +
            `Edge: ${edge}`
        };
      }
    }

    // Tool: get_recent_games
    if (q.includes('game') && (q.includes('recent') || q.includes('sim') || q.includes('score') || q.includes('last'))) {
      if (!games.length) {
        return {
          toolUsed: 'get_recent_games',
          text: 'No simulated games recorded yet. Head to Sim Game (/game) to simulate a matchup!'
        };
      }
      const lines = games.slice(0, 5).map(g => {
        const suffix = g.wentToShootout ? ' (SO)' : g.wentToOvertime ? ' (OT)' : '';
        return `• ${g.awayTeam.triCode} ${g.awayTeam.goals} - ${g.homeTeam.goals} ${g.homeTeam.triCode}${suffix}`;
      });
      return {
        toolUsed: 'get_recent_games',
        text: `Recent simulated games:\n${lines.join('\n')}`
      };
    }

    // Tool: get_franchise_status
    if (q.includes('franchise') || q.includes('record') || q.includes('season')) {
      if (!franchises.length) {
        return {
          toolUsed: 'get_franchise_status',
          text: 'No active franchises found. Start one from the Dashboard to begin tracking your season!'
        };
      }
      const f = franchises[0];
      return {
        toolUsed: 'get_franchise_status',
        text:
          `Active Franchise: ${f.name} (${f.teamName})\n` +
          `• Record: ${f.record.wins}-${f.record.losses}-${f.record.otLosses} (${f.record.points} PTS)\n` +
          `• Goals For/Against: ${f.record.goalsFor}:${f.record.goalsAgainst}\n` +
          `• Difficulty: ${f.difficulty}`
      };
    }

    // Tool: get_top_players (goalies / defensemen / forwards / overall)
    if (q.includes('top') || q.includes('best') || q.includes('leader') || q.includes('rating')) {
      let pool: Player[] = players;
      let label = 'players';
      if (q.includes('goalie') || q.includes('netmind')) {
        pool = players.filter(p => p.positionCode === 'G');
        label = 'goalies';
      } else if (q.includes('defen') || q.includes('d-man')) {
        pool = players.filter(p => p.positionCode === 'D');
        label = 'defensemen';
      } else if (q.includes('center')) {
        pool = players.filter(p => p.positionCode === 'C');
        label = 'centers';
      } else if (q.includes('wing') || q.includes('forward')) {
        pool = players.filter(p => ['LW', 'RW', 'C'].includes(p.positionCode));
        label = 'forwards';
      }

      const top = [...pool]
        .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0))
        .slice(0, 5);

      const lines = top.map(
        (p, i) => `${i + 1}. ${p.fullName} (${p.teamId}, ${p.positionCode}) — ${p.attributes?.overall ?? 0} OVR`
      );
      return {
        toolUsed: 'get_top_players',
        text: `Top ${label} by overall rating:\n${lines.join('\n')}`
      };
    }

    // Tool: get_team_roster
    const teamMatch = teams.find(
      t =>
        q.includes(t.triCode.toLowerCase()) ||
        q.includes(t.teamName.toLowerCase()) ||
        q.includes(t.fullName.toLowerCase())
    );
    if (teamMatch && (q.includes('roster') || q.includes('team') || q.includes('who'))) {
      const roster = (await this.db.getRoster(teamMatch.triCode))
        .sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0));
      const ratings = this.gameService.computeTeamRatings(roster);
      const top5 = roster.slice(0, 5).map(p => `• ${p.fullName} (${p.positionCode}) — ${p.attributes?.overall ?? 0} OVR`);
      return {
        toolUsed: 'get_team_roster',
        text:
          `${teamMatch.fullName} (${teamMatch.triCode}) — OVR ${ratings.overall} (OFF ${ratings.offense} / DEF ${ratings.defense} / GOL ${ratings.goalie})\n` +
          `Top players:\n${top5.join('\n')}`
      };
    }

    // Tool: search_players
    const playerMatch = players.filter(
      p => q.includes(p.lastName.toLowerCase()) && p.lastName.length >= 3
    );
    if (playerMatch.length > 0) {
      const p = playerMatch[0];
      const attrs: any = p.attributes || {};
      const detail =
        p.positionCode === 'G'
          ? `REF ${attrs.reflexes ?? '-'} • GLV ${attrs.glove ?? '-'} • BLK ${attrs.blocker ?? '-'} • ANG ${attrs.angles ?? '-'}`
          : `OFF ${attrs.offense ?? '-'} • DEF ${attrs.defense ?? '-'} • SHT ${attrs.shooting ?? '-'} • SPD ${attrs.speed ?? '-'}`;
      return {
        toolUsed: 'search_players',
        text: `${p.fullName} (${p.teamId}, ${p.positionCode}, #${p.sweaterNumber}) — ${attrs.overall ?? 0} OVR\n${detail}`
      };
    }

    return {
      toolUsed: 'help',
      text:
        `I'm connected to your offline HockeyEngine database (${teams.length} teams, ${players.length} players, ${games.length} simulated games).\n` +
        `Try asking:\n` +
        `• "Top 5 goalies"\n` +
        `• "Compare PHI vs EDM"\n` +
        `• "Show Flyers roster"\n` +
        `• "Recent simulated games"\n` +
        `• "Active franchise record"`
    };
  }
}
