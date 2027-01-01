import { expect, it } from "vitest";
import { IMAGE_TARGETS } from "./targets";

it("sends images to the tab that takes them", () => {
	const paths = IMAGE_TARGETS.map((target) => target.path);
	expect(paths).toContain("/convert");
	expect(paths).toContain("/pdf?mode=images-to-pdf");
	expect(paths).toContain("/color?mode=palette");
	expect(paths).toContain("/qr?mode=scan");
	expect(paths).not.toContain("/color");
	expect(paths).not.toContain("/qr");
});
