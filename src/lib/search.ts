export type Searchable = {
	names: string[];
	words?: string;
	keywords: string;
};

// "PDF to JPG" is about PDF and JPG.
const CONNECTING = ["to", "into", "from", "ke", "jadi", "dari"];

const normalize = (text: string) =>
	text
		.normalize("NFD")
		.replace(/[\p{Diacritic}-]/gu, "")
		.toLowerCase();

const hasAll = (text: string, words: string[]) =>
	words.every((word) => text.includes(word));

function hasInOrder(text: string, words: string[]) {
	let end = 0;
	return words.every((word) => {
		const start = text.indexOf(word, end);
		end = start + word.length;
		return start >= 0;
	});
}

// Every word of the query must appear somewhere. What something is called counts
// most, then other words for it, then its description.
export function search<T extends Searchable>(entries: T[], query: string): T[] {
	const typed = normalize(query).split(/\s+/).filter(Boolean);
	const words = typed.filter((word) => !CONNECTING.includes(word));
	if (words.length === 0) return entries;
	const phrase = typed.join(" ");

	const rank = (entry: T) => {
		const names = entry.names.map(normalize);
		const others = normalize(entry.words ?? "");
		const known = `${names.join(" ")} ${others}`;
		const matches = [
			names.some((name) => name.startsWith(phrase)),
			names.some((name) => name.includes(` ${phrase}`)),
			names.some((name) => hasInOrder(name, words)),
			names.some((name) => hasAll(name, words)),
			hasInOrder(others, words),
			hasAll(known, words),
			hasAll(`${known} ${normalize(entry.keywords)}`, words),
		];
		return matches.indexOf(true);
	};

	return entries
		.map((entry) => ({ entry, rank: rank(entry) }))
		.filter(({ rank }) => rank >= 0)
		.sort((a, b) => a.rank - b.rank)
		.map(({ entry }) => entry);
}
