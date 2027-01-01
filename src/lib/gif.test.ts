import { describe, expect, it } from "vitest";
import { createGif } from "./gif";

const WIDTH = 8;
const HEIGHT = 4;

function solid(red: number, green: number, blue: number) {
	const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
	for (let at = 0; at < rgba.length; at += 4) {
		rgba.set([red, green, blue, 255], at);
	}
	return rgba;
}

// How long each frame is shown, in hundredths of a second.
async function delays(gif: Blob): Promise<number[]> {
	const bytes = new DataView(await gif.arrayBuffer());
	const tableSize = (flags: number) =>
		flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0;
	const found: number[] = [];
	let at = 13 + tableSize(bytes.getUint8(10));
	const skipBlocks = () => {
		while (bytes.getUint8(at) !== 0) at += bytes.getUint8(at) + 1;
		at++;
	};
	while (bytes.getUint8(at) !== 0x3b) {
		if (bytes.getUint8(at) === 0x21) {
			if (bytes.getUint8(at + 1) === 0xf9) {
				found.push(bytes.getUint16(at + 4, true));
			}
			at += 2;
		} else {
			at += 11 + tableSize(bytes.getUint8(at + 9));
		}
		skipBlocks();
	}
	return found;
}

describe("createGif", () => {
	it("writes a GIF of the given size", async () => {
		const gif = createGif(WIDTH, HEIGHT, 10);
		gif.add(solid(255, 0, 0));
		const blob = gif.finish();
		const bytes = new DataView(await blob.arrayBuffer());
		expect(blob.type).toBe("image/gif");
		expect((await blob.text()).slice(0, 6)).toBe("GIF89a");
		expect(bytes.getUint16(6, true)).toBe(WIDTH);
		expect(bytes.getUint16(8, true)).toBe(HEIGHT);
	});

	it("keeps uneven frame rates in sync", async () => {
		const gif = createGif(WIDTH, HEIGHT, 15);
		for (let frame = 0; frame < 15; frame++) {
			gif.add(solid(frame % 2 ? 255 : 0, 0, 0));
		}
		const found = await delays(gif.finish());
		expect(found).toHaveLength(15);
		expect(found.reduce((sum, delay) => sum + delay, 0)).toBe(100);
	});

	it("shows a frame for longer instead of repeating it", async () => {
		const gif = createGif(WIDTH, HEIGHT, 10);
		gif.add(solid(0, 0, 0));
		gif.add(solid(4, 4, 4));
		gif.add(solid(0, 0, 0));
		gif.add(solid(0, 0, 255));
		expect(await delays(gif.finish())).toEqual([30, 10]);
	});
});
