import { Attributes } from "./attributes";

export class PlayerAttributes extends Attributes {
  overall: number = 50;
  offense: number = 50;
  defense: number = 50;
  speed: number = 50;
  shooting: number = 50;
  passing: number = 50;
  agility: number = 50;
  strength: number = 50;
  checking: number = 50;
  faceoffs: number = 50;
  durability: number = 50;
  fighting: number = 50;
  stickHandling: number = 50;
  poise: number = 50;
  potential: number = 50;
  motivation: number = 50;
}

export const PlayerAttributeDictionary = {
  overall: 'Overall',
  offense: 'Offense',
  defense: 'Defense',
  speed: 'Speed',
  shooting: 'Shooting',
  passing: 'Passing', 
  agility: 'Agility',
  strength: 'Strength',
  checking: 'Checking',
  faceoffs: 'Faceoffs',
  durability: 'Durability',
  fighting: 'Fighting',
  stickHandling: 'Stick Handling',
  poise: 'Poise',
  potential: 'Potential',
  motivation: 'Motivation'
}
