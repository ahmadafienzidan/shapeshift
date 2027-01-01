import { applyPalette, GIFEncoder, quantize } from "gifenc";

// A pixel is only drawn again once one of its channels moved by more than
// this. It hides camera noise, which would redraw every pixel each frame.
const TOLERANCE = 6;

// Choosing colors takes far longer than using them, and this many pixels
// represent a frame well enough.
const PALETTE_SAMPLE = 20_000;

const KEEP_PREVIOUS_FRAME = 1;

// Collects RGBA frames at a steady rate into a looping GIF. Each frame only
// holds what changed, so the still parts of a video cost next to nothing.
export function createGif(width: number, height: number, fps: number) {
	const gif = GIFEncoder();
	const shown = new Uint8ClampedArray(width * height * 4);
	// The same memory with one number per pixel instead of one per channel.
	const shownPixels = new Uint32Array(shown.buffer);
	let waiting:
		| { index: Uint8Array; palette: number[][]; start: number }
		| undefined;
	let count = 0;

	// GIFs count in hundredths of a second. Rounding when a frame starts, not
	// how long it lasts, keeps rates like 15 fps from drifting.
	const hundredths = (frame: number) => Math.round((frame * 100) / fps);

	const hasChanged = (rgba: Uint8ClampedArray, pixel: number) => {
		for (let at = pixel * 4; at < pixel * 4 + 3; at++) {
			if (Math.abs(Number(rgba[at]) - Number(shown[at])) > TOLERANCE) {
				return true;
			}
		}
		return false;
	};

	// A frame is written once the next one is known, because that is when its
	// length is.
	const write = () => {
		if (!waiting) return;
		gif.writeFrame(waiting.index, width, height, {
			palette: waiting.palette,
			delay: (hundredths(count) - hundredths(waiting.start)) * 10,
			transparent: waiting.start > 0,
			transparentIndex: waiting.palette.length - 1,
			dispose: KEEP_PREVIOUS_FRAME,
		});
	};

	return {
		add(rgba: Uint8ClampedArray<ArrayBuffer>) {
			const pixels = new Uint32Array(rgba.buffer);
			const changed: number[] = [];
			for (let pixel = 0; pixel < pixels.length; pixel++) {
				if (count === 0 || hasChanged(rgba, pixel)) changed.push(pixel);
			}
			if (changed.length > 0) {
				write();
				const colors = new Uint32Array(changed.length);
				changed.forEach((pixel, position) => {
					colors[position] = shownPixels[pixel] = Number(pixels[pixel]);
				});
				// An odd step does not land on the same columns in every row.
				const step = Math.ceil(changed.length / PALETTE_SAMPLE) | 1;
				const sample = colors.filter((_, position) => position % step === 0);
				const palette = quantize(new Uint8ClampedArray(sample.buffer), 255);
				const index = new Uint8Array(pixels.length).fill(palette.length);
				applyPalette(new Uint8ClampedArray(colors.buffer), palette).forEach(
					(color, position) => {
						index[Number(changed[position])] = color;
					},
				);
				waiting = { index, palette: [...palette, [0, 0, 0]], start: count };
			}
			count++;
		},
		finish(): Blob {
			write();
			gif.finish();
			return new Blob([gif.bytes()], { type: "image/gif" });
		},
	};
}
