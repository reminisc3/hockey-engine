import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatFormField, MatLabel, MatHint } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDividerModule } from '@angular/material/divider';
import { DatabaseService } from '../../services/database.service';
import { NhlApiService } from '../../services/nhl-api.service';
import { DEFAULT_SALARY_CAP } from '../../services/franchise.service';
import { Franchise, SimScoringSetting, Team, TradeDifficulty } from '../../models/models';

@Component({
  selector: 'app-franchise-new',
  templateUrl: './franchise-new.component.html',
  styleUrls: ['./franchise-new.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIcon,
    MatFormField,
    MatLabel,
    MatHint,
    MatInput,
    MatSelect,
    MatOption,
    MatSlideToggleModule,
    MatDividerModule
  ]
})
export class FranchiseNewComponent implements OnInit {
  teams: Team[] = [];
  creating = false;

  // Identity
  franchiseName = '';
  selectedTeamId?: number;
  startPhase: 'preseason' | 'regular' = 'preseason';

  // Franchise Settings
  difficulty: Franchise['difficulty'] = 'pro';
  tradeDifficulty: TradeDifficulty = 'normal';
  simScoring: SimScoringSetting = 'normal';
  salaryCapEnabled = true;
  salaryCapMillions = DEFAULT_SALARY_CAP / 1_000_000;
  draftRounds = 3;
  injuriesEnabled = true;
  autoSignFreeAgents = true;

  private cdr = inject(ChangeDetectorRef);

  constructor(
    private db: DatabaseService,
    private nhlApi: NhlApiService,
    private router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    this.teams = await this.db.getTeams();
    if (!this.selectedTeamId && this.teams.length) {
      const phi = this.teams.find(t => t.triCode === 'PHI') || this.teams[0];
      this.selectedTeamId = phi.id;
    }
    this.cdr.detectChanges();
  }

  get selectedTeam(): Team | undefined {
    return this.teams.find(t => t.id === this.selectedTeamId);
  }

  async createFranchise(): Promise<void> {
    const team = this.selectedTeam;
    if (!team || this.creating) return;

    this.creating = true;
    try {
      const name = this.franchiseName.trim() || `${team.teamName || team.fullName} Dynasty`;
      const cap = Math.max(50, Math.min(200, Number(this.salaryCapMillions) || 95.5)) * 1_000_000;

      const id = await this.db.createFranchise({
        name,
        teamId: team.id,
        teamTriCode: team.triCode,
        teamName: team.fullName,
        season: this.nhlApi.getCurrentSeason(),
        difficulty: this.difficulty,
        salaryCapEnabled: this.salaryCapEnabled,
        salaryCap: Math.round(cap),
        tradeDifficulty: this.tradeDifficulty,
        simScoring: this.simScoring,
        draftRounds: this.draftRounds,
        injuriesEnabled: this.injuriesEnabled,
        autoSignFreeAgents: this.autoSignFreeAgents,
        phase: this.startPhase
      });

      await this.router.navigate(['/franchise', id]);
    } finally {
      this.creating = false;
      this.cdr.detectChanges();
    }
  }
}
