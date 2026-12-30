import { CommonModule, AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MediaMatcher } from '@angular/cdk/layout';
import { RouterLink, RouterOutlet } from '@angular/router';
import { DatabaseService } from './services/database.service';
import { LoadingService } from './services/loading.service';
import { FlexModule } from 'ngx-flexible-layout/flex';
import { ExtendedModule } from 'ngx-flexible-layout/extended';
import { MatToolbar } from '@angular/material/toolbar';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSidenavContainer, MatSidenav, MatSidenavContent } from '@angular/material/sidenav';
import { MatNavList, MatListSubheaderCssMatStyler, MatListItem, MatListItemIcon, MatListItemTitle } from '@angular/material/list';
import { GlobalSearchComponent } from './components/global-search/global-search.component';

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
      RouterOutlet,
      MatMenuTrigger,
      MatMenu,
      MatMenuItem,
      MatProgressBar,
      MatSidenavContainer,
      MatSidenav,
      MatSidenavContent,
      MatNavList,
      MatListSubheaderCssMatStyler,
      MatListItem,
      MatListItemIcon,
      MatListItemTitle,
      GlobalSearchComponent
    ]
})
export class AppComponent {

  title = 'HockeyEngine';

  protected readonly isMobile = signal(true);
  private readonly _mobileQuery: MediaQueryList;
  private readonly _mobileQueryListener: () => void;
  searchEnabled: boolean = false;

  protected readonly navItems = [
    {
      icon: 'home',
      label: 'Home',
      link: '/'
    },
    {
      icon: 'emoji_events',
      label: 'Franchise Mode',
      link: '/franchise'
    },
    {
      icon: 'groups',
      label: 'Teams',
      link: '/teams'
    },
    {
      icon: 'person',
      label: 'Players',
      link: '/players'
    },
    {
      icon: 'sports_esports',
      label: 'Sim Game',
      link: '/game'
    },
    {
      icon: 'settings',
      label: 'Settings',
      link: '/settings'
    }
  ];

  constructor(
    private db: DatabaseService,
    public loadingService: LoadingService
  ) {

    const media = inject(MediaMatcher);

    this._mobileQuery = media.matchMedia('(max-width: 600px)');
    this.isMobile.set(this._mobileQuery.matches);
    this._mobileQueryListener = () => this.isMobile.set(this._mobileQuery.matches);
    this._mobileQuery.addEventListener('change', this._mobileQueryListener);

  }

  ngOnInit() {

  }

  ngOnDestroy(): void {
    this._mobileQuery.removeEventListener('change', this._mobileQueryListener);
  }

  toggleSearch() {
    this.searchEnabled = !this.searchEnabled;
  }

  exportDatabase() {
    this.db.export().then(blob => {
      const url = window.URL.createObjectURL(blob);
      window.open(url);
    });
  }

}
