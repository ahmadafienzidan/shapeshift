import type { RecordMode } from "../tools";
import { finishRecording } from "./media";
import type { Job } from "./useJob";

declare global {
	// Not part of TypeScript's types yet.
	interface MediaRecorderOptions {
		videoKeyFrameIntervalDuration?: number;
	}
}

const FRAME_RATE = 30;

const AUDIO_BITRATE = 160e3;

export type CaptureOptions = {
	mode: RecordMode;
	// The sound of the shared tab or computer.
	systemSound: boolean;
	microphone: boolean;
	facing: "user" | "environment";
};

// What is being recorded, and how to switch all of it off again. The recording
// is over when `main` ends, such as when sharing is stopped from the browser.
export type Capture = {
	stream: MediaStream;
	main: MediaStreamTrack;
	release: () => void;
};

let encoders: Promise<unknown> | undefined;

// The first time, browsers take seconds to find the video encoders of a
// computer, and recordings miss the picture until then. Asking about one makes
// them look.
export function findEncoders() {
	encoders ??= globalThis.VideoEncoder?.isConfigSupported({
		codec: "avc1.640033",
		width: 1920,
		height: 1080,
		hardwareAcceleration: "prefer-hardware",
	});
	return encoders;
}

// Unless told otherwise, browsers shrink what high-resolution screens show. But
// H.264 does not go beyond 4K.
export function sharpest(width: number, height: number) {
	const scale = Math.min(
		1,
		3840 / Math.max(width, height),
		2160 / Math.min(width, height),
	);
	return {
		width: { max: Math.round(width * scale) },
		height: { max: Math.round(height * scale) },
	};
}

async function shareScreen(sound: boolean): Promise<MediaStream | undefined> {
	const scale = Math.max(1, devicePixelRatio);
	try {
		return await navigator.mediaDevices.getDisplayMedia({
			video: {
				frameRate: FRAME_RATE,
				...sharpest(screen.width * scale, screen.height * scale),
			},
			// These are meant for voices and would spoil music.
			audio: sound && {
				autoGainControl: false,
				echoCancellation: false,
				noiseSuppression: false,
			},
		});
	} catch (error) {
		// Closing the picker is not an error, but a system that does not let the
		// browser record the screen is.
		const { name, message } = error as Error;
		if (name !== "NotAllowedError" || /system/i.test(message)) throw error;
	}
}

// Returns nothing when the person closes the screen picker or stops sharing.
export async function openCapture({
	mode,
	systemSound,
	microphone,
	facing,
}: CaptureOptions): Promise<Capture | undefined> {
	const streams: MediaStream[] = [];
	const release = () => {
		for (const stream of streams) {
			for (const track of stream.getTracks()) track.stop();
		}
	};

	if (mode === "screen") {
		const screen = await shareScreen(systemSound);
		if (!screen) return;
		streams.push(screen);
	}
	if (mode !== "screen" || microphone) {
		try {
			streams.push(
				await navigator.mediaDevices.getUserMedia({
					video: mode === "camera" && {
						width: { ideal: 1920 },
						height: { ideal: 1080 },
						frameRate: FRAME_RATE,
						facingMode: facing,
					},
					audio: mode === "sound" || microphone,
				}),
			);
		} catch (error) {
			release();
			throw error;
		}
	}

	const video = streams.flatMap((stream) => stream.getVideoTracks());
	// Sharing may have been stopped again in the meantime.
	if (video.some((track) => track.readyState === "ended")) {
		release();
		return;
	}
	const sounds = streams.filter((stream) => stream.getAudioTracks().length > 0);
	if (sounds.length < 2) {
		const tracks = [
			...video,
			...sounds.flatMap((stream) => stream.getAudioTracks()),
		];
		const [main] = tracks as [MediaStreamTrack];
		return { stream: new MediaStream(tracks), main, release };
	}

	// Players only play one sound track, so the two become one.
	const context = new AudioContext();
	const mix = context.createMediaStreamDestination();
	for (const sound of sounds) {
		context.createMediaStreamSource(sound).connect(mix);
	}
	const [main] = video as [MediaStreamTrack];
	return {
		stream: new MediaStream([...video, ...mix.stream.getAudioTracks()]),
		main,
		release: () => {
			release();
			void context.close();
		},
	};
}

// The first one the browser can write is used. In "avc3" another encoder can take
// over along the way, such as when the one of the computer fails.
const TYPES = {
	video: [
		"video/mp4;codecs=avc3.640033,mp4a.40.2",
		"video/mp4;codecs=avc1.640033,mp4a.40.2",
		"video/webm;codecs=vp9,opus",
		"video/webm;codecs=vp8,opus",
	],
	audio: [
		"audio/mp4;codecs=mp4a.40.2",
		"audio/ogg;codecs=opus",
		"audio/webm;codecs=opus",
	],
};

// Enough for sharp text at 1080p. More pixels do not need proportionally more.
const videoBitrate = (width: number, height: number) =>
	Math.round(5e6 * ((width * height) / (1920 * 1080)) ** 0.85);

// Keeps the picture at one size, and has one ready when the recording starts.
// Only Chromium can do this, and only its recordings need it.
async function steadyPicture(track: MediaStreamTrack, signal: AbortSignal) {
	if (!("MediaStreamTrackGenerator" in window)) return { track };
	const { readable } = new MediaStreamTrackProcessor({
		track: track as MediaStreamVideoTrack,
	});
	const generator = new MediaStreamTrackGenerator({ kind: "video" });
	const { writable } = generator;
	// Browsers put a bar above a shared tab, which changes its size at first.
	const settle = track.getSettings().displaySurface ? 400 : 0;
	const worker = new Worker(new URL("./steady.worker.ts", import.meta.url), {
		type: "module",
	});
	worker.postMessage({ readable, writable, settle }, [readable, writable]);
	await new Promise((resolve, reject) => {
		worker.onmessage = resolve;
		signal.onabort = () => {
			worker.terminate();
			reject(signal.reason);
		};
	});
	return {
		track: generator,
		start: () => worker.postMessage("start"),
		end: () => worker.terminate(),
	};
}

export type Recording = {
	pause: () => void;
	resume: () => void;
	stop: (job: Job) => Promise<Blob>;
	// Rejects when something goes wrong along the way. What was recorded until
	// then can still be saved.
	failed: Promise<never>;
};

export async function startRecording(
	stream: MediaStream,
	signal: AbortSignal,
): Promise<Recording> {
	const [video] = stream.getVideoTracks();
	const mimeType = TYPES[video ? "video" : "audio"].find((type) =>
		MediaRecorder.isTypeSupported(type),
	);
	if (!mimeType) throw new Error("record.error.unsupported");

	if (video) await findEncoders();
	signal.throwIfAborted();
	const { width = 1920, height = 1080 } = video?.getSettings() ?? {};
	const picture = video && (await steadyPicture(video, signal));
	const tracks = [
		...(picture ? [picture.track] : []),
		...stream.getAudioTracks(),
	];
	const recorder = new MediaRecorder(new MediaStream(tracks), {
		mimeType,
		videoBitsPerSecond: videoBitrate(width, height),
		audioBitsPerSecond: AUDIO_BITRATE,
		videoKeyFrameIntervalDuration: 2000,
	});
	const parts: Blob[] = [];
	recorder.ondataavailable = ({ data }) => parts.push(data);
	const stopped = new Promise<void>((resolve) => {
		recorder.onstop = () => {
			picture?.end?.();
			resolve();
		};
	});
	const failed = new Promise<never>((_, reject) => {
		recorder.onerror = ({ error }) => reject(error);
	});
	// Handing it over every second lets the browser move it out of the memory.
	recorder.start(1000);
	picture?.start?.();

	return {
		failed,
		pause: () => recorder.pause(),
		resume: () => recorder.resume(),
		stop: async (job) => {
			if (recorder.state !== "inactive") recorder.stop();
			await stopped;
			const recorded = new Blob(parts, { type: mimeType.split(";")[0] });
			if (recorded.size === 0) throw new Error("record.error.empty");
			try {
				return await finishRecording(recorded, job);
			} catch (error) {
				// It cannot be recorded again, so it is kept as the browser wrote it.
				console.error(error);
				return recorded;
			}
		},
	};
}
