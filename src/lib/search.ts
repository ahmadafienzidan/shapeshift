export type Searchable = {
	names: string[];
	words?: string;
	keywords: string;
};

const CONNECTING = ["to", "into", "from", "ke", "jadi", "dari"];

const normalize = (text: string) =>
	text
		.normalize("NFD")
		.replace(/[\p{Diacritic}-]/gu, "")
		.toLowerCase();

const split = (query: string) => normalize(query).split(/\s+/).filter(Boolean);

// "PDFs to JPG" is about PDF and JPG.
const subjects = (query: string) =>
	split(query)
		.filter((word) => !CONNECTING.includes(word))
		.map((word) => word.replace(/(?<=.{3})s$/, ""));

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

const knownAs = ({ names, words }: Searchable) =>
	normalize([...names, words].join(" "));

// What something is called counts most, then other words for it, then its
// description.
function rankOf(entry: Searchable, words: string[], phrase: string) {
	const names = entry.names.map(normalize);
	const others = normalize(entry.words ?? "");
	return [
		names.some((name) => name.startsWith(phrase)),
		names.some((name) => name.includes(` ${phrase}`)),
		names.some((name) => hasInOrder(name, words)),
		names.some((name) => hasAll(name, words)),
		hasInOrder(others, words),
		hasAll(knownAs(entry), words),
		hasAll(`${knownAs(entry)} ${normalize(entry.keywords)}`, words),
	].indexOf(true);
}

const sorted = <T>(found: { entry: T; rank: number }[]) =>
	found.sort((a, b) => a.rank - b.rank).map(({ entry }) => entry);

// Every word of the query must appear somewhere.
export function search<T extends Searchable>(entries: T[], query: string): T[] {
	const words = subjects(query);
	if (words.length === 0) return entries;
	const phrase = split(query).join(" ");
	return sorted(
		entries
			.map((entry) => ({ entry, rank: rankOf(entry, words, phrase) }))
			.filter(({ rank }) => rank >= 0),
	);
}

// For a query with words that nothing has, such as "compress video for
// WhatsApp": whatever goes by the most of them, if that is at least two and
// half. Descriptions don't count, they have too many words in common.
export function closest<T extends Searchable>(
	entries: T[],
	query: string,
): T[] {
	const words = subjects(query);
	const found = entries.map((entry) => {
		const text = knownAs(entry);
		const known = words.filter((word) => text.includes(word));
		return {
			entry,
			count: known.length,
			rank: rankOf(entry, known, known.join(" ")),
		};
	});
	const most = Math.max(
		2,
		words.length / 2,
		...found.map(({ count }) => count),
	);
	return sorted(found.filter(({ count }) => count === most));
}
