import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', loadComponent: () => import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: 'home', loadComponent: () => import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: 'teams', loadComponent: () => import('./components/team-list/team-list.component').then(m => m.TeamListComponent) },
  { path: 'team/:id', loadComponent: () => import('./components/team/team.component').then(m => m.TeamComponent) },
  { path: 'player/:id', loadComponent: () => import('./components/player/player.component').then(m => m.PlayerComponent) },
  { path: 'players', loadComponent: () => import('./components/player-list/player-list.component').then(m => m.PlayerListComponent) },
  { path: 'franchise', loadComponent: () => import('./components/franchise-list/franchise-list.component').then(m => m.FranchiseListComponent) },
  { path: 'franchise/new', loadComponent: () => import('./components/franchise-new/franchise-new.component').then(m => m.FranchiseNewComponent) },
  { path: 'franchise/:id/game/:gameId', loadComponent: () => import('./components/matchup-preview/matchup-preview.component').then(m => m.MatchupPreviewComponent) },
  { path: 'franchise/:id', loadComponent: () => import('./components/franchise/franchise.component').then(m => m.FranchiseComponent) },
  { path: 'game', loadComponent: () => import('./components/game/game.component').then(m => m.GameComponent) },
  { path: 'settings', loadComponent: () => import('./components/settings/settings.component').then(m => m.SettingsComponent) }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
