
import { Component, EventEmitter, inject, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FlexLayoutModule } from 'ngx-flexible-layout';
import { Player } from 'src/app/models/player';
import { PlayerAttributeDictionary, PlayerAttributes } from 'src/app/models/player-attributes';
import { DatabaseService } from 'src/app/services/database.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { GoalieAttributeDictionary, GoalieAttributes } from 'src/app/models/goalie-attributes';

@Component({
  selector: 'player-attribute-editor',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, FlexLayoutModule, MatButtonModule],
  templateUrl: './player-attribute-editor.component.html',
  styleUrl: './player-attribute-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true
})
export class PlayerAttributeEditorComponent {

  @Input() player!: Player;
  @Output() saved = new EventEmitter<void>();

  attributeFormGroup: FormGroup;
  attributes: {key: string, label: string}[] = [];
  private _snackBar = inject(MatSnackBar);

  constructor(private dbService: DatabaseService) {
    console.debug(this.attributes);
  }

  ngOnInit() {

    const attributeDictionary = (this.player.positionCode != 'G' ? PlayerAttributeDictionary : GoalieAttributeDictionary);
    this.attributes = Object.keys(attributeDictionary).map(key => ({ key, label: attributeDictionary[key] }));

    //ENSURE PLAYER MODEL HAS ATTRIBUTTES DEFINED
    this.player.attributes = this.player.attributes || (this.player.positionCode != 'G' ? new PlayerAttributes() : new GoalieAttributes());

    //BUILD FORM CONTROLS
    const formControlMap = Object.keys(this.player.attributes).reduce((acc, key) => {
      acc[key] = new FormControl(this.player.attributes[key]);
      return acc;
    }, {});

    this.attributeFormGroup = new FormGroup(formControlMap);

  }

  saveAttributes() {

    Object.keys(this.player.attributes).forEach(key => {
      this.player.attributes[key] = this.attributeFormGroup.get(key).value;
    });

    this.dbService.updatePlayer(this.player).then(() => {
      this.saved.emit();
      this._snackBar.open('Player attributes saved', 'Dismiss', { duration: 3000 });
    });

  }

}
