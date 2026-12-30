import { CommonModule, AsyncPipe } from '@angular/common';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { MediaMatcher } from '@angular/cdk/layout';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DatabaseService } from './services/database.service';
import { LoadingService } from './services/loading.service';
import { ColorMode, ThemeService } from './services/theme.service';
import { FlexModule } from 'ngx-flexible-layout/flex';
import { ExtendedModule } from 'ngx-flexible-layout/extended';
import { MatToolbar } from '@angular/material/toolbar';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatDivider } from '@angular/material/divider';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSidenavContainer, MatSidenav, MatSidenavContent } from '@angular/material/sidenav';
import { MatNavList, MatListSubheaderCssMatStyler, MatListItem, MatListItemIcon, MatListItemTitle } from '@angular/material/list';
import { GlobalSearchComponent } from './components/global-search/global-search.component';
import { AiChatComponent } from './components/ai-chat/ai-chat.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    AsyncPipe,
    FlexModule,
    ExtendedModule,
    MatToolbar,
    MatIconButton,
    MatIcon,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatMenuTrigger,
    MatMenu,
    MatMenuItem,
    MatDivider,
    MatProgressBar,
    MatSidenavContainer,
    MatSidenav,
    MatSidenavContent,
    MatNavList,
    MatListSubheaderCssMatStyler,
    MatListItem,
    MatListItemIcon,
    MatListItemTitle,
    GlobalSearchComponent,
    AiChatComponent
  ]
})
export class AppComponent implements OnDestroy {
  title = 'HockeyEngine';

  protected readonly isMobile = signal(false);
  protected readonly chatOpen = signal(false);
  private readonly _mobileQuery: MediaQueryList;
  private readonly _mobileQueryListener: () => void;
  searchEnabled = false;

  protected readonly navItems = [
    { icon: 'home', label: 'Dashboard', link: '/' },
    { icon: 'emoji_events', label: 'Franchise Mode', link: '/franchise' },
    { icon: 'groups', label: 'Teams', link: '/teams' },
    { icon: 'person', label: 'Players', link: '/players' },
    { icon: 'sports_esports', label: 'Sim Game', link: '/game' },
    { icon: 'settings', label: 'Settings', link: '/settings' }
  ];

  constructor(
    private db: DatabaseService,
    public loadingService: LoadingService,
    public themeService: ThemeService
  ) {
    const media = inject(MediaMatcher);
    this._mobileQuery = media.matchMedia('(max-width: 720px)');
    this.isMobile.set(this._mobileQuery.matches);
    this._mobileQueryListener = () => this.isMobile.set(this._mobileQuery.matches);
    this._mobileQuery.addEventListener('change', this._mobileQueryListener);
  }

  ngOnDestroy(): void {
    this._mobileQuery.removeEventListener('change', this._mobileQueryListener);
  }

  toggleSearch(): void {
    this.searchEnabled = !this.searchEnabled;
  }

  toggleChat(): void {
    this.chatOpen.update(open => !open);
  }

  setTheme(themeId: string): void {
    this.themeService.setTheme(themeId);
  }

  setColorMode(mode: ColorMode): void {
    this.themeService.setColorMode(mode);
  }

  exportDatabase(): void {
    this.db.downloadBackup(true);
  }
}
