export class CoachAttributes {
	offense: number;
	defense: number;
	system: number;
	motivation: number;
	teaching: number;
}

export class Coach {
	firstName: string;
	lastName: string;
	dateOfBirth: Date;
	age: number;
	teamId: number;
	totalCups: number;
	morale: number;
	potential: number;
	attributes: CoachAttributes;
}
