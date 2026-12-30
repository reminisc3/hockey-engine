import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule, AsyncPipe } from '@angular/common';
import { DatabaseService, SeedProgress } from 'src/app/services/database.service';
import {
  MatAccordion,
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
  MatExpansionPanelDescription
} from '@angular/material/expansion';
import { MatActionList, MatListItem, MatListItemIcon, MatListItemTitle, MatListItemLine } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    AsyncPipe,
    MatAccordion,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatExpansionPanelDescription,
    MatActionList,
    MatListItem,
    MatIcon,
    MatListItemIcon,
    MatListItemTitle,
    MatListItemLine,
    MatProgressBar,
    MatButtonModule,
    MatDivider
  ]
})
export class SettingsComponent implements OnInit {
  seedProgress$: Observable<SeedProgress>;
  summary = { teams: 0, players: 0, franchises: 0, games: 0 };
  statusMessage = '';
  isError = false;

  private cdr = inject(ChangeDetectorRef);

  constructor(private db: DatabaseService) {
    this.seedProgress$ = this.db.seedProgress$;
  }

  async ngOnInit(): Promise<void> {
    await this.refreshSummary();
  }

  async refreshSummary(): Promise<void> {
    this.summary = await this.db.getStatsSummary();
    this.cdr.detectChanges();
  }

  async onSyncAll(): Promise<void> {
    this.statusMessage = '';
    this.isError = false;
    try {
      const result = await this.db.seedAll();
      this.statusMessage = `Synced ${result.teams} teams and ${result.players} players from NHL API.`;
      await this.refreshSummary();
    } catch (err: any) {
      this.isError = true;
      this.statusMessage = err?.message || 'Failed to sync from NHL API. Check your connection or dev proxy.';
    }
  }

  async onExportPortable(): Promise<void> {
    this.statusMessage = '';
    this.isError = false;
    await this.db.downloadBackup(true);
    this.statusMessage = 'Exported portable JSON seed backup.';
  }

  async onExportDexie(): Promise<void> {
    this.statusMessage = '';
    this.isError = false;
    await this.db.downloadBackup(false);
    this.statusMessage = 'Exported full Dexie IndexedDB backup.';
  }

  async onImportFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.statusMessage = '';
    this.isError = false;
    try {
      const result = await this.db.import(file);
      this.statusMessage = `Imported ${result.teams} teams and ${result.players} players from ${file.name}.`;
      await this.refreshSummary();
    } catch (err: any) {
      this.isError = true;
      this.statusMessage = `Import failed: ${err?.message || 'Invalid JSON file.'}`;
    } finally {
      input.value = '';
    }
  }

  async onRestoreBundled(): Promise<void> {
    this.statusMessage = '';
    this.isError = false;
    try {
      const result = await this.db.restoreBundledSeed();
      this.statusMessage = `Restored bundled baseline: ${result.teams} teams and ${result.players} players.`;
      await this.refreshSummary();
    } catch (err: any) {
      this.isError = true;
      this.statusMessage = `Restore failed: ${err?.message || 'Unknown error'}`;
    }
  }

  getProgressValue(progress: SeedProgress): number {
    if (!progress.totalTeams) return 0;
    return Math.round((progress.completedTeams / progress.totalTeams) * 100);
  }
}
