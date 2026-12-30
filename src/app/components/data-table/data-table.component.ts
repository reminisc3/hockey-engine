import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  MatTable,
  MatColumnDef,
  MatHeaderCellDef,
  MatHeaderCell,
  MatCellDef,
  MatCell,
  MatHeaderRowDef,
  MatHeaderRow,
  MatRowDef,
  MatRow,
  MatNoDataRow,
  MatTableDataSource
} from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort, MatSortHeader, SortDirection } from '@angular/material/sort';
import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { GetPropertyPipe } from 'src/app/pipes/get-property.pipe';

export interface TableColumn {
  name: string;
  label: string;
  filterable?: boolean;
  align?: 'left' | 'right' | 'center';
}

export interface TableOptions {
  pageSize?: number;
  pageSizeOptions?: number[];
  searchPlaceholder?: string;
}

@Component({
  selector: 'app-data-table',
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    FormsModule,
    MatTable,
    MatSort,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatSortHeader,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatNoDataRow,
    MatPaginator,
    MatFormField,
    MatInput,
    MatLabel,
    MatSuffix,
    MatSelect,
    MatOption,
    MatIcon,
    MatIconButton,
    GetPropertyPipe
  ]
})
export class DataTableComponent implements OnInit, OnChanges {
  @Input() columns: TableColumn[] = [];
  @Input() dataRows: any[] = [];
  @Input() options: TableOptions = {
    pageSize: 15,
    pageSizeOptions: [10, 15, 25, 50, 100],
    searchPlaceholder: 'Search all columns...'
  };
  @Input() sortBy?: string;
  @Input() sortDirection: SortDirection = 'asc';

  @Output() loadRow = new EventEmitter<{ row: any; event: MouseEvent }>();

  dataSource: MatTableDataSource<any> = new MatTableDataSource();

  @ViewChild(MatPaginator, { static: true }) paginator!: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort!: MatSort;
  @ViewChild(MatTable, { static: true }) table!: MatTable<any>;

  protected columnNames: string[] = [];
  protected filterableColumns: TableColumn[] = [];
  protected searchText = '';
  protected columnFilters: Record<string, string> = {};
  protected filterOptions: Record<string, string[]> = {};

  constructor() {
    this.dataSource.sortingDataAccessor = (item: any, property: string) =>
      this.getNestedValue(item, property);
    this.dataSource.filterPredicate = (row: any, filterJson: string) =>
      this.matchesFilter(row, filterJson);
  }

  ngOnInit(): void {
    this.syncColumns();
    this.updateDataSource();
    if (this.sortBy) {
      this.sort.sort({ id: this.sortBy, start: this.sortDirection, disableClear: false });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['columns']) {
      this.syncColumns();
    }
    if (changes['dataRows'] && !changes['dataRows'].isFirstChange()) {
      this.updateDataSource();
    }
  }

  private syncColumns(): void {
    this.columnNames = (this.columns || []).map(c => c.name);
    this.filterableColumns = (this.columns || []).filter(c => c.filterable);
  }

  private getNestedValue(item: any, property: string): string | number {
    if (!item || !property) return '';
    const value = property.split('.').reduce((acc, prop) => (acc != null ? acc[prop] : undefined), item);
    if (typeof value === 'number') return value;
    return value != null ? String(value) : '';
  }

  private matchesFilter(row: any, filterJson: string): boolean {
    if (!filterJson) return true;
    const state = JSON.parse(filterJson) as { search: string; cols: Record<string, string> };

    for (const [col, expected] of Object.entries(state.cols)) {
      if (expected) {
        const actual = String(this.getNestedValue(row, col));
        if (actual !== expected) return false;
      }
    }

    if (state.search) {
      const q = state.search.toLowerCase();
      return this.columns.some(col =>
        String(this.getNestedValue(row, col.name)).toLowerCase().includes(q)
      );
    }

    return true;
  }

  private buildFilterOptions(): void {
    const next: Record<string, string[]> = {};
    for (const col of this.filterableColumns) {
      const set = new Set<string>();
      for (const row of this.dataRows || []) {
        const val = String(this.getNestedValue(row, col.name)).trim();
        if (val) set.add(val);
      }
      next[col.name] = Array.from(set).sort((a, b) => a.localeCompare(b));
    }
    this.filterOptions = next;
  }

  updateDataSource(): void {
    this.dataSource.data = this.dataRows || [];
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
    this.buildFilterOptions();
    this.emitFilterState();
  }

  applyFilter(): void {
    this.emitFilterState();
  }

  clearSearch(): void {
    this.searchText = '';
    this.emitFilterState();
  }

  clearAllFilters(): void {
    this.searchText = '';
    this.columnFilters = {};
    this.emitFilterState();
  }

  hasActiveFilters(): boolean {
    return !!this.searchText.trim() || Object.values(this.columnFilters).some(v => !!v);
  }

  private emitFilterState(): void {
    this.dataSource.filter = JSON.stringify({
      search: this.searchText.trim().toLowerCase(),
      cols: this.columnFilters
    });
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  onLoadRow(row: any, event: MouseEvent): void {
    this.loadRow.emit({ row, event });
  }
}
