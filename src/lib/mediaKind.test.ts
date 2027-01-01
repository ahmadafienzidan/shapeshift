import { expect, it } from "vitest";
import { AUDIO_KIND, MEDIA_KIND, VIDEO_KIND } from "./mediaKind";

const named = (name: string, type = "") => new File([], name, { type });

it("recognizes files by type or, when the system does not know it, by name", () => {
	expect(VIDEO_KIND.matches(named("clip", "video/mp4"))).toBe(true);
	expect(VIDEO_KIND.matches(named("clip.MKV"))).toBe(true);
	expect(AUDIO_KIND.matches(named("song", "audio/x-m4a"))).toBe(true);
	expect(AUDIO_KIND.matches(named("song.flac"))).toBe(true);
});

it("tells videos, sound, and other files apart", () => {
	const video = named("clip.mp4", "video/mp4");
	const song = named("song.mp3", "audio/mpeg");
	const photo = named("photo.jpg", "image/jpeg");
	expect([video, song, photo].map(VIDEO_KIND.matches)).toEqual([
		true,
		false,
		false,
	]);
	expect([video, song, photo].map(MEDIA_KIND.matches)).toEqual([
		true,
		true,
		false,
	]);
});
