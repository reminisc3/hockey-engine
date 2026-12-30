import { Attributes } from "./attributes";

export class GoalieAttributes extends Attributes {
    overall: number = 50;
    speed: number = 50;
    agility: number = 50;
    glove: number = 50;
    fiveHole: number = 50;
    breakaway: number = 50;
    vision: number = 50;
    angles: number = 50;
    aggressiveness: number = 50;
    blocker: number = 50;
    passing: number = 50;
    reflexes: number = 50;
    stickHandling: number = 50;
    durability: number = 50;
    poise: number = 50;
    potential: number = 50;
    motivation: number = 50;
}

export const GoalieAttributeDictionary = {
    overall: 'Overall',
    speed: 'Speed',
    agility: 'Agility',
    glove: 'Glove',
    fiveHole: 'Five Hole',
    breakaway: 'Breakaway',
    vision: 'Vision',
    angles: 'Angles',
    aggressiveness: 'Aggressiveness',
    blocker: 'Blocker',
    passing: 'Passing',
    reflexes: 'Reflexes',
    durability: 'Durability',
    stickHandling: 'Stick Handling',
    poise: 'Poise',
    potential: 'Potential',
    motivation: 'Motivation'
}
