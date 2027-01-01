import { expect, it } from "vitest";
import { IMAGE_TARGETS, TARGET_GROUPS, targetsFor } from "./targets";

it("sends images to the tab that takes them", () => {
	const paths = IMAGE_TARGETS.map((target) => target.path);
	expect(paths).toContain("/convert");
	expect(paths).toContain("/pdf?mode=images-to-pdf");
	expect(paths).toContain("/color?mode=palette");
	expect(paths).toContain("/qr?mode=scan");
	expect(paths).not.toContain("/color");
	expect(paths).not.toContain("/qr");
});

it.each([
	["photo.heic", ["open.images"]],
	["clip.mov", ["open.videos"]],
	["song.mp3", ["open.audio"]],
	["scan.pdf", ["open.pdfs"]],
	["photos.zip", ["open.zips"]],
	["package.json", ["open.json", "open.data"]],
	["contacts.csv", ["open.data"]],
	["config.yml", ["open.data"]],
])("knows what to do with %s", (name, titleIds) => {
	expect(
		targetsFor([new File([], name)]).map((group) => group.titleId),
	).toEqual([...titleIds, "open.any"]);
});

it("lists no target in two groups, which would clash in menus", () => {
	const ids = TARGET_GROUPS.flatMap(({ targets }) =>
		targets.map(({ id }) => id),
	);
	expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
});

it("has something for every file", () => {
	const [group, ...others] = targetsFor([new File([], "report.docx")]);
	expect(others).toEqual([]);
	expect(group?.targets.map((target) => target.path)).toEqual([
		"/zip?mode=create",
		"/checksum",
		"/base64?mode=encode-file",
	]);
});

it("lists a group for each kind of file", () => {
	const files = [
		new File([], "a.png", { type: "image/png" }),
		new File([], "b.pdf"),
	];
	expect(targetsFor(files).map((group) => group.titleId)).toEqual([
		"open.images",
		"open.pdfs",
		"open.any",
	]);
});
