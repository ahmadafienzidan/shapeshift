import { describe, expect, it } from "vitest";
import { closest, search } from "./search";

const ENTRIES = [
	{ names: ["Image Converter", "Konversi Gambar"], keywords: "heic jpg" },
	{ names: ["Resize Image", "Ubah Ukuran"], keywords: "tanpa mengubah warna" },
	{ names: ["Compress", "Kompres"], keywords: "images" },
	{ names: ["Compress", "Kompres"], keywords: "pdf" },
	{ names: ["Color", "Warna"], keywords: "palette r-g-b" },
];

const found = (query: string) =>
	search(ENTRIES, query).map((entry) => ENTRIES.indexOf(entry));

describe("search", () => {
	it("returns everything for an empty query", () => {
		expect(found("  ")).toEqual([0, 1, 2, 3, 4]);
	});

	it("requires every word and ignores case and accents", () => {
		expect(found("COMPRESS pdf")).toEqual([3]);
		expect(found("cölor")).toEqual([4]);
	});

	it("ranks a name in either language above keyword matches", () => {
		expect(found("warna")).toEqual([4, 1]);
		expect(found("ukuran")).toEqual([1]);
	});

	it("skips words like to and from", () => {
		expect(found("heic to jpg")).toEqual([0]);
		expect(found("heic ke jpg")).toEqual([0]);
		expect(found("to")).toEqual(found(""));
	});

	it("tells directions apart by the order of the words", () => {
		const entries = [
			{ names: ["Images to PDF"], words: "jpg png to pdf", keywords: "" },
			{ names: ["PDF to images"], words: "pdf to jpg png", keywords: "" },
		];
		const first = (query: string) => search(entries, query)[0]?.names[0];
		expect(first("jpg to pdf")).toBe("Images to PDF");
		expect(first("pdf to jpg")).toBe("PDF to images");
		expect(first("pdf to png")).toBe("PDF to images");
		expect(first("image to pdf")).toBe("Images to PDF");
	});

	it("ignores hyphens", () => {
		expect(found("he-ic")).toEqual([0]);
		expect(found("rgb")).toEqual([4]);
	});

	it("finds the singular of a plural", () => {
		const entries = [{ names: ["Crop"], keywords: "photo" }];
		expect(search(entries, "crop photos")).toEqual(entries);
	});

	it("ranks names starting with the query first", () => {
		expect(found("gambar")).toEqual([0]);
		expect(found("im")).toEqual([0, 1, 2]);
	});
});

describe("closest", () => {
	const entries = [
		{ names: ["PDF Tools"], keywords: "compress pdf for printing" },
		{ names: ["Compress"], words: "shrink photo", keywords: "" },
		{ names: ["PDF Tools Compress"], words: "shrink", keywords: "" },
	];
	const near = (query: string) =>
		closest(entries, query).map((entry) => entries.indexOf(entry));

	it("finds what goes by the most words of the query", () => {
		expect(near("compress pdf for whatsapp")).toEqual([2]);
		expect(near("how to shrink photos")).toEqual([1]);
	});

	it("ranks a name above other words", () => {
		const tools = [
			{ names: ["Resize"], words: "photo crop", keywords: "" },
			{ names: ["Crop Photo"], keywords: "" },
		];
		expect(closest(tools, "crop photo online")).toEqual([tools[1], tools[0]]);
	});

	it("finds nothing when too few words are known", () => {
		expect(near("remove pdf")).toEqual([]);
		expect(near("compress pdf for whatsapp on my phone")).toEqual([]);
	});
});
