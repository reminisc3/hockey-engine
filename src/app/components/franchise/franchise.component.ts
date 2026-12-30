import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { DatabaseService } from '../../services/database.service';
import { GameService } from '../../services/game.service';
import { Franchise, Player, SimulatedGame, Team } from '../../models/models';

@Component({
  selector: 'app-franchise',
  templateUrl: './franchise.component.html',
  styleUrls: ['./franchise.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIcon]
})
export class FranchiseComponent implements OnInit {
  franchise?: Franchise;
  roster: Player[] = [];
  games: SimulatedGame[] = [];
  teams: Team[] = [];
  simming = false;

  private cdr = inject(ChangeDetectorRef);

  constructor(
    private route: ActivatedRoute,
    private db: DatabaseService,
    private gameService: GameService
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(async params => {
      const id = Number(params['id']);
      if (!id) return;
      await this.loadFranchise(id);
    });
  }

  async loadFranchise(id: number): Promise<void> {
    const f = await this.db.getFranchise(id);
    this.franchise = f;
    if (!f) return;

    const [roster, games, teams] = await Promise.all([
      this.db.getRoster(f.teamTriCode),
      this.db.getGames(f.id),
      this.db.getTeams()
    ]);

    this.roster = roster.sort((a, b) => (b.attributes?.overall ?? 0) - (a.attributes?.overall ?? 0));
    this.games = games;
    this.teams = teams;
    this.cdr.detectChanges();
  }

  async simNextGame(): Promise<void> {
    if (!this.franchise || this.simming) return;
    const myTeam = this.teams.find(t => t.triCode === this.franchise!.teamTriCode);
    const opponents = this.teams.filter(t => t.triCode !== this.franchise!.teamTriCode);
    if (!myTeam || !opponents.length) return;

    const opponent = opponents[Math.floor(Math.random() * opponents.length)];
    const isHome = Math.random() < 0.5;
    this.simming = true;
    try {
      await this.gameService.simulateMatchup(
        isHome ? myTeam : opponent,
        isHome ? opponent : myTeam,
        this.franchise.id
      );
      await this.loadFranchise(this.franchise.id!);
    } finally {
      this.simming = false;
    }
  }
}
