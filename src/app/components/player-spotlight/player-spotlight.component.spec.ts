import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PlayerSpotlightComponent } from './player-spotlight.component';

describe('PlayerSpotlightComponent', () => {
  let component: PlayerSpotlightComponent;
  let fixture: ComponentFixture<PlayerSpotlightComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayerSpotlightComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PlayerSpotlightComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
