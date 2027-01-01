import { describe, expect, it } from "vitest";
import { search } from "./search";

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

	it("ranks names starting with the query first", () => {
		expect(found("gambar")).toEqual([0]);
		expect(found("im")).toEqual([0, 1, 2]);
	});
});
