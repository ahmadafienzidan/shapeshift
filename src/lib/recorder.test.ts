import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type CaptureOptions, openCapture, sharpest } from "./recorder";

const OPTIONS: CaptureOptions = {
	mode: "screen",
	systemSound: false,
	microphone: true,
	facing: "user",
};

const getDisplayMedia = vi.fn();
const getUserMedia = vi.fn();

const blocked = (message: string) =>
	new DOMException(message, "NotAllowedError");

beforeEach(() => {
	vi.stubGlobal("navigator", {
		mediaDevices: { getDisplayMedia, getUserMedia },
	});
	vi.stubGlobal("screen", { width: 1920, height: 1080 });
	vi.stubGlobal("devicePixelRatio", 1);
});

afterEach(() => vi.unstubAllGlobals());

it("records screens as sharp as they are, up to 4K", () => {
	const size = (width: number, height: number) => {
		const limits = sharpest(width, height);
		return [limits.width.max, limits.height.max];
	};
	expect(size(1920, 1080)).toEqual([1920, 1080]);
	expect(size(1440, 2560)).toEqual([1440, 2560]);
	expect(size(5120, 2880)).toEqual([3840, 2160]);
	expect(size(5120, 1440)).toEqual([3840, 1080]);
	expect(size(3840, 2560)).toEqual([3240, 2160]);
});

it("returns nothing when the screen picker is closed", async () => {
	getDisplayMedia.mockRejectedValueOnce(blocked("Permission denied"));
	expect(await openCapture(OPTIONS)).toBeUndefined();
	expect(getUserMedia).not.toHaveBeenCalled();
});

it("fails when the system blocks recording the screen", async () => {
	getDisplayMedia.mockRejectedValueOnce(blocked("Permission denied by system"));
	await expect(openCapture(OPTIONS)).rejects.toThrow("by system");
});

it("stops sharing the screen when the microphone is blocked", async () => {
	const track = { stop: vi.fn() };
	getDisplayMedia.mockResolvedValueOnce({ getTracks: () => [track] });
	getUserMedia.mockRejectedValueOnce(blocked("Permission denied"));
	await expect(openCapture(OPTIONS)).rejects.toThrow("Permission denied");
	expect(track.stop).toHaveBeenCalled();
});
