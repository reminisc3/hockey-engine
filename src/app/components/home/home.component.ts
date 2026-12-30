import { Component, OnInit } from '@angular/core';
import { FlexModule } from 'ngx-flexible-layout/flex';
import { MatButton } from '@angular/material/button';

@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    styleUrls: ['./home.component.scss'],
    standalone: true,
    imports: [FlexModule, MatButton]
})
export class HomeComponent implements OnInit {

  constructor() { }

  ngOnInit(): void {
  }

}
