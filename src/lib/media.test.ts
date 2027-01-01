import { describe, expect, it } from "vitest";
import {
	encodeVideo,
	fitSize,
	frameTimes,
	pictureSettings,
	sharpestVideo,
	type VideoSource,
} from "./media";

const phone: VideoSource = {
	codec: "avc",
	width: 1080,
	height: 1920,
	frameRate: 30,
	bitrate: 17e6,
};

const any = Number.POSITIVE_INFINITY;

describe("fitSize", () => {
	it("measures the shorter side, whichever way the video is turned", () => {
		expect(fitSize(1920, 1080, 720)).toEqual({ width: 1280, height: 720 });
		expect(fitSize(1080, 1920, 720)).toEqual({ width: 720, height: 1280 });
	});

	it("never enlarges", () => {
		expect(fitSize(640, 360, 1080)).toEqual({ width: 640, height: 360 });
	});

	it("makes odd sizes even", () => {
		expect(fitSize(1365, 767, any)).toEqual({ width: 1366, height: 768 });
	});
});

describe("encodeVideo", () => {
	it("gives each level less data than the one before", () => {
		const bitrates = (
			["original", "light", "recommended", "strong"] as const
		).map((level) => encodeVideo(phone, level, "mp4").bitrate);
		expect(bitrates).toEqual([...bitrates].sort((a, b) => b - a));
		expect(new Set(bitrates).size).toBe(4);
	});

	it("shrinks videos that are small already", () => {
		const small = { ...phone, bitrate: 1e6 };
		expect(encodeVideo(small, "light", "mp4").bitrate).toBeLessThan(1e6);
	});

	it("needs less data for WebM and for fewer pixels", () => {
		const { bitrate } = encodeVideo(phone, "recommended", "mp4");
		expect(encodeVideo(phone, "recommended", "webm").bitrate).toBeLessThan(
			bitrate,
		);
		expect(encodeVideo(phone, "recommended", "mp4", 720).bitrate).toBeLessThan(
			bitrate,
		);
	});

	it("decodes odd sizes without the graphics card", () => {
		const odd = { ...phone, width: 1365 };
		expect(encodeVideo(odd, "light", "mp4").hardwareAcceleration).toBe(
			"prefer-software",
		);
	});
});

describe("sharpestVideo", () => {
	const options = { format: "mp4", shortSide: any, sound: true } as const;
	const shortSide = (bitrate: number, limit = any) =>
		sharpestVideo(phone, bitrate, { ...options, shortSide: limit }).width;

	it("keeps the resolution when there is enough data for it", () => {
		expect(shortSide(5e6)).toBe(1080);
	});

	it("lowers it step by step when there is not", () => {
		expect(shortSide(1.2e6)).toBe(720);
		expect(shortSide(0.6e6)).toBe(480);
		expect(shortSide(0.1e6)).toBe(240);
	});

	it("stays within the chosen resolution and uses all the data", () => {
		expect(shortSide(5e6, 720)).toBe(720);
		expect(sharpestVideo(phone, 1234567.8, options).bitrate).toBe(1234568);
	});
});

describe("pictureSettings", () => {
	// Two pieces, each after its length in four bytes: a delimiter (type 9) and
	// the settings (type 7).
	const keyFrame = [0, 0, 0, 2, 9, 240, 0, 0, 0, 3, 0x67, 1, 2];

	it("finds the settings among the pieces of a frame", () => {
		expect(pictureSettings(new Uint8Array(keyFrame))).toBe("103,1,2");
	});

	it("reads frames that are part of a larger buffer", () => {
		const buffer = new Uint8Array([255, 255, ...keyFrame, 255]);
		expect(pictureSettings(buffer.subarray(2, 15))).toBe("103,1,2");
	});

	it("returns nothing for frames without them", () => {
		const frame = new Uint8Array([0, 0, 0, 2, 0x65, 1]);
		expect(pictureSettings(frame)).toBeUndefined();
	});
});

describe("frameTimes", () => {
	it("spreads frames over the selection", () => {
		expect(frameTimes({ start: 2, end: 3 }, 4)).toEqual([2, 2.25, 2.5, 2.75]);
	});

	it("has at least one frame", () => {
		expect(frameTimes({ start: 2, end: 2.1 }, 4)).toEqual([2]);
	});
});
