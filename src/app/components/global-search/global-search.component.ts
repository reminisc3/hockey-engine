import { NgFor, NgIf } from '@angular/common';
import { Component } from '@angular/core';
import { FormControl, FormsModule } from '@angular/forms';
import { MatAutocomplete, MatOption } from '@angular/material/autocomplete';
import { MatFormField } from '@angular/material/form-field';
import { Subject } from 'rxjs';
import { SearchResult, SearchService } from 'src/app/services/search.service';

@Component({
  selector: 'app-global-search',
  templateUrl: './global-search.component.html',
  styleUrl: './global-search.component.scss',
})
export class GlobalSearchComponent {

  searchControl = new FormControl();
  searchResults$ = new Subject<SearchResult[]>();

  constructor(private searchService: SearchService) {
    this.searchResults$ = this.searchService.searchResults$;
  }

  ngOnInit() {

    this.searchControl.valueChanges.subscribe(query => {
      this.searchService.search(query);
    });

  }

}
