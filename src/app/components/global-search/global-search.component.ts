import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatAutocomplete, MatAutocompleteSelectedEvent, MatAutocompleteTrigger, MatOption } from '@angular/material/autocomplete';
import { MatIconButton } from '@angular/material/button';
import { MatFormField, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { Router } from '@angular/router';
import { debounceTime, Subject } from 'rxjs';
import { SearchResult, SearchService } from 'src/app/services/search.service';

@Component({
  selector: 'app-global-search',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconButton, MatSuffix, MatIcon, MatFormField, MatInput, MatAutocomplete, MatOption, AsyncPipe, MatAutocompleteTrigger],
  templateUrl: './global-search.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './global-search.component.scss'
})
export class GlobalSearchComponent {

  searchControl = new FormControl();
  searchResults$ = new Subject<SearchResult[]>();

  constructor(private searchService: SearchService, private router: Router) {
    this.searchResults$ = this.searchService.searchResults$;
  }

  ngOnInit() {

    this.searchControl.valueChanges.pipe(debounceTime(300)).subscribe(query => {
      query = (query || '').trim().toLowerCase();
      if(query) {
        this.searchService.search(query);
      }
    });

  }

  displayFn(result: SearchResult): string {
    return result?.title || '';
  }

  onSearchResultSelected(event: MatAutocompleteSelectedEvent) {

    const result = event.option.value;

    console.debug(result);
    this.searchControl.reset();
    this.router.navigate(['/player', result.data.id]);
  }

}
