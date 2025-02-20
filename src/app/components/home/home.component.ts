<<<<<<< HEAD
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
=======
import { Component, OnInit } from '@angular/core';
import { FlexModule } from 'ngx-flexible-layout/flex';
import { MatButton } from '@angular/material/button';
>>>>>>> 494e28c7 (Updates)

@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    styleUrls: ['./home.component.scss'],
<<<<<<< HEAD
<<<<<<< HEAD
    changeDetection: ChangeDetectionStrategy.Eager,
=======
>>>>>>> 356a680d (Update packages)
    standalone: false
=======
    imports: [FlexModule, MatButton]
>>>>>>> 494e28c7 (Updates)
})
export class HomeComponent implements OnInit {

  constructor() { }

  ngOnInit(): void {
  }

}
