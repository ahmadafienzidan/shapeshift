export type CharacterSet = "lowercase" | "uppercase" | "digits" | "symbols";

export const CHARACTER_SETS: {
	id: CharacterSet;
	label: string;
	characters: string;
}[] = [
	{ id: "lowercase", label: "a-z", characters: "abcdefghijklmnopqrstuvwxyz" },
	{ id: "uppercase", label: "A-Z", characters: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
	{ id: "digits", label: "0-9", characters: "0123456789" },
	{ id: "symbols", label: "!@#", characters: "!@#$%^&*()-_=+[]{};:,.?|" },
];

export type PasswordOptions =
	| {
			kind: "random";
			length: number;
			sets: CharacterSet[];
			avoidLookalikes: boolean;
	  }
	| { kind: "pronounceable"; words: number }
	| { kind: "pin"; length: number };

const LOOKALIKES = /[Il1|O0o]/g;

const CONSONANTS = "bcdfghjklmnprstvwz";
const VOWELS = "aeiou";
const SYLLABLES_PER_WORD = 3;

// Draws past the last full multiple of `max` are repeated, because a plain
// modulo would favor the low numbers.
export function randomIndex(max: number): number {
	const [draw] = crypto.getRandomValues(new Uint32Array(1)) as unknown as [
		number,
	];
	return draw < 2 ** 32 - (2 ** 32 % max) ? draw % max : randomIndex(max);
}

const pick = (characters: string) =>
	characters.charAt(randomIndex(characters.length));

const repeat = (count: number, make: () => string) =>
	Array.from({ length: count }, make);

function alphabets(sets: CharacterSet[], avoidLookalikes: boolean): string[] {
	return CHARACTER_SETS.filter(({ id }) => sets.includes(id)).map(
		({ characters }) =>
			avoidLookalikes ? characters.replace(LOOKALIKES, "") : characters,
	);
}

// Whole passwords are redrawn until every set appears, which keeps all valid
// ones equally likely. Forcing one character of each set in would not.
function randomPassword(length: number, sets: string[]): string {
	const all = sets.join("");
	const password = repeat(length, () => pick(all));
	return sets.every((set) => password.some((char) => set.includes(char)))
		? password.join("")
		: randomPassword(length, sets);
}

const word = () =>
	repeat(SYLLABLES_PER_WORD, () => pick(CONSONANTS) + pick(VOWELS)).join("");

function pronounceablePassword(words: number): string {
	const text = repeat(words, word).join("-");
	const number = String(randomIndex(100)).padStart(2, "0");
	return `${text.charAt(0).toUpperCase()}${text.slice(1)}-${number}`;
}

export function generatePassword(options: PasswordOptions): string {
	switch (options.kind) {
		case "random":
			return randomPassword(
				options.length,
				alphabets(options.sets, options.avoidLookalikes),
			);
		case "pronounceable":
			return pronounceablePassword(options.words);
		case "pin":
			return repeat(options.length, () => pick("0123456789")).join("");
	}
}

export function entropyBits(options: PasswordOptions): number {
	switch (options.kind) {
		case "random":
			return (
				options.length *
				Math.log2(
					alphabets(options.sets, options.avoidLookalikes).join("").length,
				)
			);
		case "pronounceable":
			return (
				options.words *
					SYLLABLES_PER_WORD *
					Math.log2(CONSONANTS.length * VOWELS.length) +
				Math.log2(100)
			);
		case "pin":
			return options.length * Math.log2(10);
	}
}

export type Strength = "weak" | "fair" | "strong" | "excellent";

export function strengthOf(bits: number): Strength {
	if (bits < 45) return "weak";
	if (bits < 64) return "fair";
	return bits < 90 ? "strong" : "excellent";
}
