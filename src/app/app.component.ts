<<<<<<< HEAD
<<<<<<< HEAD
import { Component, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
=======
import { Component, ChangeDetectorRef, signal, inject } from '@angular/core';
>>>>>>> 81ba187c (Updates)
import { UntypedFormControl } from '@angular/forms';
=======
import { Component, signal, inject } from '@angular/core';
<<<<<<< HEAD
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
>>>>>>> 494e28c7 (Updates)
=======
>>>>>>> a4d488e7 (Refactor code structure for improved readability and maintainability)
import { MediaMatcher } from '@angular/cdk/layout';
import { DatabaseService } from './services/database.service';
import { LoadingService } from './services/loading.service';
import { FlexModule } from 'ngx-flexible-layout/flex';
import { MatToolbar } from '@angular/material/toolbar';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AsyncPipe, CommonModule } from '@angular/common';
import { ExtendedModule } from 'ngx-flexible-layout/extended';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSidenavContainer, MatSidenav, MatSidenavContent } from '@angular/material/sidenav';
import { MatNavList, MatListSubheaderCssMatStyler, MatListItem, MatListItemIcon, MatListItemTitle } from '@angular/material/list';
import { GlobalSearchComponent } from './components/global-search/global-search.component';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    imports: [FlexModule, MatToolbar, MatIconButton, MatIcon, RouterLink, NgIf, ExtendedModule, MatFormField, MatInput, FormsModule, MatAutocompleteTrigger, ReactiveFormsModule, MatAutocomplete, NgFor, MatOption, MatMenuTrigger, MatMenu, MatMenuItem, MatProgressBar, MatSidenavContainer, MatSidenav, MatNavList, MatListSubheaderCssMatStyler, MatListItem, MatListItemIcon, MatListItemTitle, MatSidenavContent, RouterOutlet, AsyncPipe, GlobalSearchComponent]
>>>>>>> 494e28c7 (Updates)
=======
    imports: [CommonModule, FlexModule, MatToolbar, MatIconButton, MatIcon, RouterLink, ExtendedModule, MatMenuTrigger, MatMenu, MatMenuItem, MatProgressBar, MatSidenavContainer, MatSidenav, MatNavList, MatListSubheaderCssMatStyler, MatListItem, MatListItemIcon, MatListItemTitle, MatSidenavContent, RouterOutlet, AsyncPipe, GlobalSearchComponent]
>>>>>>> a4d488e7 (Refactor code structure for improved readability and maintainability)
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
