import { describe, expect, it, vi } from "vitest";
import {
	createArchive,
	entryStub,
	extractEntries,
	extractEntry,
	extractToFolder,
	openArchive,
	splitPath,
	zipErrorId,
} from "./archive";
import { ZIP_KIND } from "./zipKind";

const file = (path: string, content: string) => {
	const { name } = splitPath(path);
	return Object.defineProperty(
		new File([content], name, { lastModified: Date.UTC(2026, 0, 2, 3, 4, 6) }),
		"webkitRelativePath",
		{ value: path === name ? "" : path },
	);
};

const zip = async (files: File[], password = "", onProgress = () => {}) =>
	new File([await createArchive(files, password, onProgress)], "test.zip");

const caught = (promise: Promise<unknown>) =>
	promise.then(
		() => undefined,
		(error) => zipErrorId(error) ?? String(error),
	);

// The parts of a File System Access directory that extractToFolder uses.
function fakeFolder(name: string, files: Record<string, Blob[]>, path = "") {
	const folders = new Set<string>();
	return {
		name,
		folders,
		async *keys() {
			yield* folders;
		},
		async getDirectoryHandle(child: string) {
			folders.add(child);
			return fakeFolder(child, files, `${path}${child}/`);
		},
		async getFileHandle(child: string) {
			return {
				async createWritable() {
					const chunks: BlobPart[] = [];
					return new WritableStream({
						write: (chunk) => void chunks.push(chunk),
						close: () => {
							files[`${path}${child}`] = [new Blob(chunks)];
						},
					});
				},
			};
		},
	} as unknown as FileSystemDirectoryHandle & { folders: Set<string> };
}

describe("createArchive and openArchive", () => {
	it("round-trips names, folders, dates, and contents", async () => {
		const entries = await openArchive(
			await zip([file("readme.txt", "hi"), file("foto/libur é.txt", "halo")]),
		);
		expect(entries.map((entry) => entry.filename)).toEqual([
			"readme.txt",
			"foto/libur é.txt",
		]);
		const files = await extractEntries(entries, "", () => {});
		expect(files.map((item) => item.name)).toEqual([
			"readme.txt",
			"libur é.txt",
		]);
		expect(await files[1]?.text()).toBe("halo");
		expect(files[1]?.type).toBe("text/plain");
		expect(files[1]?.lastModified).toBe(Date.UTC(2026, 0, 2, 3, 4, 6));
	});

	it("keeps both files when two share a path", async () => {
		const entries = await openArchive(
			await zip([file("a.txt", "1"), file("A.txt", "2")]),
		);
		expect(entries.map((entry) => entry.filename)).toEqual([
			"a.txt",
			"A (2).txt",
		]);
	});

	it("reports progress across all files up to 100%", async () => {
		const onProgress = vi.fn();
		await zip(
			[file("a.txt", "x".repeat(100)), file("b.txt", "y".repeat(300))],
			"",
			onProgress,
		);
		const values = onProgress.mock.calls.map(([value]) => value);
		expect(values).toEqual([...values].sort((a, b) => a - b));
		expect(values.at(-1)).toBe(1);
	});

	it("hides the copies macOS adds", async () => {
		const entries = await openArchive(
			await zip([file("a.txt", "1"), file("__MACOSX/._a.txt", "2")]),
		);
		expect(entries.map((entry) => entry.filename)).toEqual(["a.txt"]);
	});

	it("names files that are not ZIPs as such", async () => {
		expect(await caught(openArchive(new File(["nope"], "a.zip")))).toBe(
			"zip.error.format",
		);
	});
});

describe("passwords", () => {
	it("locks contents with AES-256 and opens them with the password", async () => {
		const archive = await zip([file("a.txt", "secret")], "pa55");
		expect(await archive.text()).not.toContain("secret");
		const [entry] = await openArchive(archive);
		if (!entry) throw new Error("no entry");
		expect(entry.encrypted).toBe(true);
		expect(entry.extraFieldAES?.strength).toBe(3);
		expect(await (await extractEntry(entry, "pa55")).text()).toBe("secret");
	});

	it("tells a missing password from a wrong one", async () => {
		const [entry] = await openArchive(await zip([file("a.txt", "x")], "pa55"));
		if (!entry) throw new Error("no entry");
		expect(await caught(extractEntry(entry, ""))).toBe("zip.error.locked");
		expect(await caught(extractEntry(entry, "no"))).toBe("zip.error.password");
	});

	it("leaves the archive unlocked without one", async () => {
		const [entry] = await openArchive(await zip([file("a.txt", "x")]));
		expect(entry?.encrypted).toBe(false);
	});
});

describe("extractToFolder", () => {
	it("recreates the folders inside a new one, never an existing one", async () => {
		const written: Record<string, Blob[]> = {};
		const parent = fakeFolder("Downloads", written);
		parent.folders.add("Test");
		const entries = await openArchive(
			await zip([file("a.txt", "1"), file("sub/deep/b.txt", "2")], "pa55"),
		);
		const name = await extractToFolder(
			entries,
			"pa55",
			parent,
			"test",
			() => {},
		);
		expect(name).toBe("test (2)");
		expect(Object.keys(written)).toEqual([
			"test (2)/a.txt",
			"test (2)/sub/deep/b.txt",
		]);
		expect(await written["test (2)/sub/deep/b.txt"]?.[0]?.text()).toBe("2");
	});
});

describe("entryStub", () => {
	it("carries the name and type without extracting", async () => {
		const [entry] = await openArchive(await zip([file("x/photo.jpg", "abc")]));
		if (!entry) throw new Error("no entry");
		const stub = entryStub(entry);
		expect([stub.name, stub.type, stub.size]).toEqual([
			"photo.jpg",
			"image/jpeg",
			0,
		]);
	});
});

describe("ZIP_KIND", () => {
	it("recognizes ZIPs by type or name", () => {
		const match = (name: string, type = "") =>
			ZIP_KIND.matches(new File([], name, { type }));
		expect(match("a.ZIP")).toBe(true);
		expect(match("a", "application/zip")).toBe(true);
		expect(match("a", "application/x-zip-compressed")).toBe(true);
		expect(match("a.gz", "application/gzip")).toBe(false);
	});
});
