import { unzipSync } from "fflate";
import type { DropItem } from "react-aria-components";
import { describe, expect, it } from "vitest";
import { collectDropItems, createZip, formatBytes, uniqueName } from "./files";

describe("formatBytes", () => {
	it("picks B, KB, MB, or GB", () => {
		expect(formatBytes(512)).toBe("512 B");
		expect(formatBytes(2048)).toBe("2 KB");
		expect(formatBytes(5 * 1024 * 1024 + 300_000)).toBe("5.3 MB");
		expect(formatBytes(2.5 * 1024 ** 3)).toBe("2.50 GB");
	});
});

describe("uniqueName", () => {
	it("numbers repeats before the extension, ignoring case", () => {
		const taken = new Set<string>();
		expect(
			["a.jpg", "A.JPG", "a.jpg", "README", "readme"].map((name) =>
				uniqueName(name, taken),
			),
		).toEqual(["a.jpg", "A (2).JPG", "a (3).jpg", "README", "readme (2)"]);
	});

	it("leaves dots in folder names alone", () => {
		const taken = new Set(["v1.2/notes"]);
		expect(uniqueName("v1.2/notes", taken)).toBe("v1.2/notes (2)");
	});
});

describe("collectDropItems", () => {
	const file = (name: string) =>
		({ kind: "file", getFile: async () => new File([name], name) }) as DropItem;
	const folder = (name: string, entries: DropItem[]) =>
		({
			kind: "directory",
			name,
			async *getEntries() {
				yield* entries;
			},
		}) as unknown as DropItem;

	it("gives files from dropped folders their path, like a folder picker", async () => {
		const files = await collectDropItems([
			file("loose.txt"),
			folder("trip", [file("a.jpg"), folder("day 2", [file("b.jpg")])]),
		]);
		expect(files.map((item) => [item.name, item.webkitRelativePath])).toEqual([
			["loose.txt", new File([], "x").webkitRelativePath],
			["a.jpg", "trip/a.jpg"],
			["b.jpg", "trip/day 2/b.jpg"],
		]);
	});
});

describe("createZip", () => {
	it("keeps every file when names collide", async () => {
		const zip = await createZip([
			{ name: "photo.jpg", blob: new Blob(["a"]) },
			{ name: "photo.jpg", blob: new Blob(["b"]) },
			{ name: "photo (2).jpg", blob: new Blob(["c"]) },
		]);
		const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
		const contents = Object.fromEntries(
			Object.entries(files).map(([name, bytes]) => [
				name,
				new TextDecoder().decode(bytes),
			]),
		);
		expect(contents).toEqual({
			"photo.jpg": "a",
			"photo (2).jpg": "b",
			"photo (2) (2).jpg": "c",
		});
	});
});
