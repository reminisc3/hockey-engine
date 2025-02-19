<<<<<<< HEAD
import { Component, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
=======
import { Component, ChangeDetectorRef, signal, inject } from '@angular/core';
>>>>>>> 81ba187c (Updates)
import { UntypedFormControl } from '@angular/forms';
import { MediaMatcher } from '@angular/cdk/layout';
import { Subject } from 'rxjs';
import { DatabaseService } from './services/database.service';
import { SearchService, SearchResult } from './services/search.service';
import { NhlApiService } from './services/nhl-api.service';
import { LoadingService } from './services/loading.service';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
})
export class AppComponent {

  title = 'HockeyEngine';
  mobileQuery: MediaQueryList;
  searchControl = new UntypedFormControl();
  searchEnabled: boolean = false;
  searchResults$ = new Subject<SearchResult[]>();

  protected readonly isMobile = signal(true);
  private readonly _mobileQuery: MediaQueryList;
  private readonly _mobileQueryListener: () => void;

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
    private nhlApi: NhlApiService,
    private searchService: SearchService,
    public loadingService: LoadingService,
    changeDetectorRef: ChangeDetectorRef
  ) {

    const media = inject(MediaMatcher);

    this._mobileQuery = media.matchMedia('(max-width: 600px)');
    this.isMobile.set(this._mobileQuery.matches);
    this._mobileQueryListener = () => this.isMobile.set(this._mobileQuery.matches);
    this._mobileQuery.addEventListener('change', this._mobileQueryListener);

  }

  ngOnInit() {

    //So we do not have to expose SearchService to public
    this.searchResults$ = this.searchService.searchResults$;

    this.searchControl.valueChanges.subscribe(query => {
      this.searchService.search(query);
    });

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
