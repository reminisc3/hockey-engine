import { Component, EventEmitter, Input, Output, SimpleChanges, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort, MatSortHeader, SortDirection } from '@angular/material/sort';

import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { GetPropertyPipe } from 'src/app/pipes/get-property.pipe';

export class TableColumn {
  name: string;
  label: string;
}

export class TableOptions {

  constructor() {

  }

}

@Component({
    selector: 'app-data-table',
    templateUrl: './data-table.component.html',
    styleUrl: './data-table.component.scss',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatSortHeader, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatPaginator, MatFormField, MatInput, MatLabel, GetPropertyPipe]
})
export class DataTableComponent {

  @Input()
  columns: TableColumn[];

  @Input()
  dataRows: any[] = [];

  @Input()
  options?: TableOptions = new TableOptions();

  @Input()
  sortBy?: string;

  @Input()
  sortDirection?: SortDirection = 'asc';

  @Output()
  loadRow = new EventEmitter<any>();

  dataSource: MatTableDataSource<any> = new MatTableDataSource();

  @ViewChild(MatPaginator, {static: true}) paginator!: MatPaginator;
  @ViewChild(MatSort, {static: true}) sort!: MatSort;
  @ViewChild(MatTable, {static: true}) table!: MatTable<any>;

  protected columnNames: string[] = [];

  constructor() {
    this.dataSource.sortingDataAccessor = this.sortDataAccessor;
  }

  ngOnInit() {
    this.columnNames = this.columns.map(x => x.name);
    this.updateDataSource();
    this.sort.sort({id: this.sortBy, start: this.sortDirection, disableClear: false});
  }

  ngAfterViewInit() {
    
  }

  ngOnChanges(changes: SimpleChanges) {
    if(!changes['dataRows']?.isFirstChange()) {
      this.updateDataSource();
    }
  }

  private sortDataAccessor(item: any, property: string): string|number {

    if(property.includes('.')) {
      const properties = property.split('.');
      let value = item;
      for(const prop of properties) {
        if(value && value.hasOwnProperty(prop)) {
          value = value[prop];
        }
        else {
          return '';
        }
      }
      return value || '';
    }

    return item[property];

  }

  updateDataSource() {
    this.dataSource.data = this.dataRows;
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
    this.dataSource.sortingDataAccessor = this.sortDataAccessor;
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  onLoadRow(row: any, event: MouseEvent) {
    this.loadRow.next({
      row: row,
      event: event
    });
  }

}
