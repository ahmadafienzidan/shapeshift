import {
	ADTS,
	AdtsOutputFormat,
	type AudioCodec,
	BlobSource,
	BufferTarget,
	CanvasSink,
	Conversion,
	type ConversionAudioOptions,
	type ConversionOptions,
	type ConversionVideoOptions,
	canEncodeAudio,
	EncodedAudioPacketSource,
	EncodedPacketSink,
	EncodedVideoPacketSource,
	FLAC,
	FlacOutputFormat,
	getFirstEncodableAudioCodec,
	Input,
	type InputAudioTrack,
	type InputFormat,
	type InputVideoTrack,
	MATROSKA,
	type MetadataTags,
	MkvOutputFormat,
	MovOutputFormat,
	MP3,
	MP4,
	Mp3OutputFormat,
	Mp4OutputFormat,
	OGG,
	OggOutputFormat,
	Output,
	type OutputFormat,
	QTFF,
	Quality,
	StreamTarget,
	type StreamTargetChunk,
	type VideoCodec,
	WAVE,
	WavOutputFormat,
	WEBM,
	WebMOutputFormat,
} from "mediabunny";
import type { Range } from "./clip";
import { createGif } from "./gif";
import type { Job } from "./useJob";

// HLS playlists are left out on purpose: reading one downloads its videos.
const CONTAINERS: [InputFormat, () => OutputFormat][] = [
	[MP4, () => new Mp4OutputFormat()],
	[QTFF, () => new MovOutputFormat()],
	[WEBM, () => new WebMOutputFormat()],
	[MATROSKA, () => new MkvOutputFormat()],
	[MP3, () => new Mp3OutputFormat()],
	[WAVE, () => new WavOutputFormat()],
	[OGG, () => new OggOutputFormat()],
	[FLAC, () => new FlacOutputFormat()],
	[ADTS, () => new AdtsOutputFormat()],
];

async function withInput<T>(
	file: Blob,
	use: (input: Input) => Promise<T>,
): Promise<T> {
	const input = new Input({
		formats: CONTAINERS.map(([format]) => format),
		source: new BlobSource(file),
	});
	try {
		if (!(await input.canRead())) throw new Error("media.error.unreadable");
		return await use(input);
	} finally {
		input.dispose();
	}
}

async function sameFormat(input: Input): Promise<OutputFormat> {
	const inputFormat = await input.getFormat();
	const container = CONTAINERS.find(([format]) => format === inputFormat);
	if (!container) throw new Error("media.error.unreadable");
	return container[1]();
}

async function convert(
	input: Input,
	format: OutputFormat,
	options: Omit<ConversionOptions, "input" | "output">,
	{ onProgress, signal }: Job,
): Promise<Blob> {
	const target = new BufferTarget();
	const output = new Output({ format, target });
	const conversion = await Conversion.init({
		input,
		output,
		tracks: "primary",
		showWarnings: false,
		...options,
	});
	// The library drops what it cannot convert, which would go unnoticed.
	const dropped = conversion.discardedTracks.find(
		({ reason }) => reason !== "discarded_by_user",
	);
	if (dropped) throw new Error(`media.error.${dropped.track.type}`);

	signal.throwIfAborted();
	signal.addEventListener("abort", () => conversion.cancel());
	conversion.onProgress = onProgress;
	const [mimeType] = await Promise.all([
		output.getMimeType(),
		conversion.execute(),
	]);
	return new Blob([target.buffer as ArrayBuffer], {
		type: mimeType.split(";")[0],
	});
}

// Phones store where a video was taken in its tags, so videos lose all of them.
// Sound keeps its title, artist, and so on.
const songTags = ({ raw, ...tags }: MetadataTags): MetadataTags => tags;

export type MediaInfo = { duration: number; width?: number; height?: number };

export function readMedia(file: File): Promise<MediaInfo> {
	return withInput(file, async (input) => {
		const video = await input.getPrimaryVideoTrack();
		return {
			duration: await input.computeDuration(),
			width: await video?.getDisplayWidth(),
			height: await video?.getDisplayHeight(),
		};
	});
}

const STRIP = { count: 12, width: 120, height: 72 };

// Pictures from along a video, side by side in one image.
export function filmstrip(file: File): Promise<Blob> {
	return withInput(file, async (input) => {
		const video = await primaryVideo(input);
		const duration = await input.computeDuration();
		const { count, width, height } = STRIP;
		const sink = new CanvasSink(video, {
			width,
			height,
			fit: "cover",
			decoderOptions: {
				hardwareAcceleration: hardwareFor({
					width: await video.getDisplayWidth(),
					height: await video.getDisplayHeight(),
				}),
			},
		});
		const canvas = new OffscreenCanvas(width * count, height);
		const context = canvas.getContext("2d");
		const times = Array.from(
			{ length: count },
			(_, index) => ((index + 0.5) * duration) / count,
		);
		let left = 0;
		for await (const frame of sink.canvasesAtTimestamps(times)) {
			if (frame) context?.drawImage(frame.canvas, left, 0);
			left += width;
		}
		return canvas.convertToBlob({ type: "image/jpeg" });
	});
}

// Scales down until the shorter side fits, so "720p" means the same for
// upright and wide videos. Encoders need even sizes.
export function fitSize(width: number, height: number, shortSide: number) {
	const scale = Math.min(1, shortSide / Math.min(width, height));
	const even = (length: number) => Math.round((length * scale) / 2) * 2;
	return { width: even(width), height: even(height) };
}

export type VideoFormat = "mp4" | "webm";

const VIDEO_CODECS = { mp4: "avc", webm: "vp9" } as const;

export type VideoLevel = "original" | "light" | "recommended" | "strong";

// `video` is for 1080p at 30 fps. `share` caps it relative to the source, so
// videos that are already small get smaller too.
const LEVELS: Record<
	VideoLevel,
	{ video: number; share: number; audio: number }
> = {
	original: { video: 12e6, share: 1.5, audio: 192e3 },
	light: { video: 8e6, share: 0.75, audio: 160e3 },
	recommended: { video: 4.5e6, share: 0.6, audio: 128e3 },
	strong: { video: 2e6, share: 0.35, audio: 96e3 },
};

export type VideoSource = {
	codec: VideoCodec | null;
	width: number;
	height: number;
	frameRate: number;
	bitrate: number;
};

async function measure(track: InputVideoTrack): Promise<VideoSource> {
	const stats = await track.computePacketStats();
	return {
		codec: await track.getCodec(),
		width: await track.getDisplayWidth(),
		height: await track.getDisplayHeight(),
		frameRate: stats.averagePacketRate,
		bitrate: stats.averageBitrate,
	};
}

// Chrome's hardware decoders fail on odd sizes, which recordings of a window
// often have.
function hardwareFor({ width, height }: { width: number; height: number }) {
	return width % 2 || height % 2 ? "prefer-software" : "no-preference";
}

export function encodeVideo(
	source: VideoSource,
	level: VideoLevel,
	format: VideoFormat,
	shortSide = Number.POSITIVE_INFINITY,
) {
	const size = fitSize(source.width, source.height, shortSide);
	// Neither more pixels nor more frames need proportionally more data, and
	// VP9 needs about a third less of it than H.264.
	const factor =
		((size.width * size.height) / (1920 * 1080)) ** 0.85 *
		(source.frameRate / 30) ** 0.6 *
		(format === "webm" ? 0.65 : 1);
	return {
		...size,
		fit: "fill" as const,
		codec: VIDEO_CODECS[format],
		hardwareAcceleration: hardwareFor(source) as HardwareAcceleration,
		bitrate: Math.round(
			Math.min(
				LEVELS[level].video * factor,
				source.bitrate * LEVELS[level].share,
			),
		),
	};
}

type VideoEncoding = ReturnType<typeof encodeVideo>;

const videoOptions = ({
	bitrate,
	...options
}: VideoEncoding): ConversionVideoOptions => ({
	...options,
	quality: new Quality({ bitrate }),
});

// Sound that is small enough already is copied as it is, without any loss. The
// other codecs stand in for the first in browsers that cannot make it.
async function encodeAudio(
	track: InputAudioTrack,
	codecs: [AudioCodec, ...AudioCodec[]],
	bitrate: number,
): Promise<ConversionAudioOptions> {
	const [best] = codecs;
	const { averageBitrate } = await track.computePacketStats(200);
	if ((await track.getCodec()) === best && averageBitrate <= bitrate * 1.1) {
		return {};
	}
	return {
		codec: (await getFirstEncodableAudioCodec(codecs)) ?? best,
		quality: new Quality({ bitrate }),
	};
}

export type VideoOptions = {
	format: VideoFormat;
	shortSide: number;
	sound: boolean;
};

function canCopy(source: VideoSource, { format, shortSide }: VideoOptions) {
	return (
		source.codec === VIDEO_CODECS[format] &&
		Math.min(source.width, source.height) <= shortSide
	);
}

function remakeVideo(
	input: Input,
	video: VideoEncoding | "copy",
	audioBitrate: number,
	{ format, sound }: VideoOptions,
	job: Job,
): Promise<Blob> {
	return convert(
		input,
		format === "mp4" ? new Mp4OutputFormat() : new WebMOutputFormat(),
		{
			video: video === "copy" ? {} : videoOptions(video),
			audio: (track) =>
				sound
					? encodeAudio(
							track,
							format === "mp4" ? ["aac", "opus"] : ["opus"],
							audioBitrate,
						)
					: { discard: true },
			tags: {},
		},
		job,
	);
}

async function primaryVideo(input: Input): Promise<InputVideoTrack> {
	const track = await input.getPrimaryVideoTrack();
	if (!track) throw new Error("media.error.noVideo");
	return track;
}

export function compressVideo(
	file: File,
	level: VideoLevel,
	options: VideoOptions,
	job: Job,
): Promise<Blob> {
	return withInput(file, async (input) => {
		const source = await measure(await primaryVideo(input));
		return remakeVideo(
			input,
			level === "original" && canCopy(source, options)
				? "copy"
				: encodeVideo(source, level, options.format, options.shortSide),
			LEVELS[level].audio,
			options,
			job,
		);
	});
}

const SHORT_SIDES = [1440, 1080, 720, 480, 360, 240];

const MIN_BITRATE = 100e3;

// The highest resolution that still looks fine at `bitrate`.
export function sharpestVideo(
	source: VideoSource,
	bitrate: number,
	{ format, shortSide }: VideoOptions,
): VideoEncoding {
	const sizes = [
		shortSide,
		...SHORT_SIDES.filter((side) => side < shortSide),
	].map((side) => encodeVideo(source, "strong", format, side));
	const smallest = sizes[sizes.length - 1] as VideoEncoding;
	const video = sizes.find((size) => size.bitrate <= bitrate) ?? smallest;
	return { ...video, bitrate: Math.round(bitrate) };
}

// Makes a video no larger than `maxBytes`.
export function fitVideo(
	file: File,
	maxBytes: number,
	options: VideoOptions,
	job: Job,
): Promise<Blob> {
	return withInput(file, async (input) => {
		const source = await measure(await primaryVideo(input));
		if (file.size <= maxBytes && canCopy(source, options)) {
			const { audio } = LEVELS.original;
			return remakeVideo(input, "copy", audio, options, job);
		}
		const audio = options.sound ? LEVELS.strong.audio : 0;
		// Leaves a little room for what the file format itself takes up.
		let bitrate =
			((maxBytes * 8) / (await input.computeDuration())) * 0.97 - audio;
		for (;;) {
			if (bitrate < MIN_BITRATE) throw new Error("media.error.limit");
			const video = sharpestVideo(source, bitrate, options);
			const blob = await remakeVideo(input, video, audio, options, job);
			if (blob.size <= maxBytes) return blob;
			// Encoders only aim for a bitrate, so correct for how far off it was.
			bitrate *= (maxBytes / blob.size) * 0.97;
		}
	});
}

export type AudioFormat = "mp3" | "m4a" | "wav";

export function convertAudio(
	file: File,
	{ format, bitrate }: { format: AudioFormat; bitrate: number },
	job: Job,
): Promise<Blob> {
	return withInput(file, async (input) => {
		if (!(await input.getPrimaryAudioTrack())) {
			throw new Error("media.error.noAudio");
		}
		if (format === "mp3" && !(await canEncodeAudio("mp3"))) {
			const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
			registerMp3Encoder();
		}
		const output = {
			mp3: () => new Mp3OutputFormat(),
			m4a: () => new Mp4OutputFormat(),
			wav: () => new WavOutputFormat(),
		}[format]();
		return convert(
			input,
			output,
			{
				video: { discard: true },
				audio: (track) =>
					format === "wav"
						? { codec: "pcm-s16" }
						: encodeAudio(track, [format === "mp3" ? "mp3" : "aac"], bitrate),
				tags: songTags,
			},
			job,
		);
	});
}

// Sound is stored in pieces of a few hundredths of a second. Allowing for one
// lets it be copied.
const CUT_TOLERANCE = 0.03;

// Keeps the file's own format. An exact cut re-encodes the video unless a
// complete picture happens to be stored right at its start. Otherwise
// everything is copied, along with what lies between that picture and the start.
export function trimMedia(
	file: File,
	{ start, end, exact }: Range & { exact: boolean },
	job: Job,
): Promise<Blob> {
	return withInput(file, async (input) => {
		const inputFormat = await input.getFormat();
		return convert(
			input,
			await sameFormat(input),
			{
				trim: { start, end },
				copy: exact
					? { boundaryTolerance: CUT_TOLERANCE, shiftTolerance: CUT_TOLERANCE }
					: { shiftTolerance: Number.POSITIVE_INFINITY },
				video: async (track) => {
					if (!exact) return {};
					const packets = new EncodedPacketSink(track);
					const picture = await packets.getKeyPacket(start);
					return picture && start - picture.timestamp <= CUT_TOLERANCE
						? {}
						: videoOptions(
								encodeVideo(
									await measure(track),
									"original",
									inputFormat === WEBM ? "webm" : "mp4",
								),
							);
				},
				tags: (await input.getPrimaryVideoTrack()) ? {} : songTags,
			},
			job,
		);
	});
}

// H.264 repeats its settings, such as the size of the picture, at the start of
// every key frame. Each piece of a frame comes after its length.
export function pictureSettings(keyFrame: Uint8Array): string | undefined {
	const view = new DataView(
		keyFrame.buffer,
		keyFrame.byteOffset,
		keyFrame.byteLength,
	);
	for (let start = 4; start < keyFrame.length; ) {
		const end = start + view.getUint32(start - 4);
		if ((view.getUint8(start) & 31) === 7) {
			return keyFrame.subarray(start, end).join();
		}
		start = end + 4;
	}
}

async function changesSettings(track: InputVideoTrack): Promise<boolean> {
	if ((await track.getCodec()) !== "avc") return false;
	const packets = new EncodedPacketSink(track);
	let packet = await packets.getFirstPacket();
	const settings = packet && pictureSettings(packet.data);
	while (packet) {
		if (pictureSettings(packet.data) !== settings) return true;
		packet = await packets.getNextKeyPacket(packet);
	}
	return false;
}

// Blobs can move to the disk, so this works for files of many gigabytes.
function blobTarget() {
	let blob = new Blob();
	const target = new StreamTarget(
		new WritableStream<StreamTargetChunk>({
			write({ data, position }) {
				blob = new Blob([
					blob.slice(0, position),
					data,
					blob.slice(position + data.length),
				]);
			},
		}),
		{ chunked: true },
	);
	return { target, read: (type: string) => new Blob([blob], { type }) };
}

// Copies all packets into a new file of the same format.
async function repack(
	input: Input,
	type: string,
	{ onProgress, signal }: Job,
): Promise<Blob> {
	const { target, read } = blobTarget();
	const output = new Output({ format: await sameFormat(input), target });
	const video = await input.getPrimaryVideoTrack();
	const audio = await input.getPrimaryAudioTrack();
	const copies: (() => Promise<void>)[] = [];

	const config = await video?.getDecoderConfig();
	if (video && config) {
		const source = new EncodedVideoPacketSource(
			(await video.getCodec()) as VideoCodec,
		);
		output.addVideoTrack(source, { rotation: await video.getRotation() });
		const duration = await video.computeDuration();
		// Fewer players know "avc3", which only differs when the settings change.
		const decoderConfig = {
			...config,
			codec: config.codec.replace("avc3", "avc1"),
		};
		copies.push(async () => {
			for await (const packet of new EncodedPacketSink(video).packets()) {
				signal.throwIfAborted();
				await source.add(packet, { decoderConfig });
				onProgress(Math.min(1, packet.timestamp / duration));
			}
			source.close();
		});
	}

	const audioConfig = await audio?.getDecoderConfig();
	if (audio && audioConfig) {
		const source = new EncodedAudioPacketSource(
			(await audio.getCodec()) as AudioCodec,
		);
		output.addAudioTrack(source);
		copies.push(async () => {
			for await (const packet of new EncodedPacketSink(audio).packets()) {
				await source.add(packet, { decoderConfig: audioConfig });
			}
			source.close();
		});
	}

	await output.start();
	await Promise.all(copies.map((copy) => copy()));
	await output.finalize();
	return read(type);
}

// Browsers write recordings as they go. Some players cannot open the result, or
// do not know how long it is, so this makes an ordinary file of it.
export function finishRecording(recorded: Blob, job: Job): Promise<Blob> {
	return withInput(recorded, async (input) => {
		const video = await input.getPrimaryVideoTrack();
		if (!video || !(await changesSettings(video))) {
			return repack(input, recorded.type, job);
		}
		// Most players only read the first settings, so all of it has to be made
		// again with one encoder and in one size.
		const encoding = encodeVideo(await measure(video), "original", "mp4");
		return convert(
			input,
			await sameFormat(input),
			{ video: { ...videoOptions(encoding), fit: "contain" } },
			job,
		);
	});
}

export function frameTimes({ start, end }: Range, fps: number): number[] {
	return Array.from(
		{ length: Math.max(1, Math.round((end - start) * fps)) },
		(_, frame) => start + frame / fps,
	);
}

export function videoToGif(
	file: File,
	{ range, longSide, fps }: { range: Range; longSide: number; fps: number },
	{ onProgress, signal }: Job,
): Promise<Blob> {
	return withInput(file, async (input) => {
		const video = await primaryVideo(input);
		if (!(await video.canDecode())) throw new Error("media.error.video");

		const width = await video.getDisplayWidth();
		const height = await video.getDisplayHeight();
		const scale = Math.min(1, longSide / Math.max(width, height));
		const size = {
			width: Math.round(width * scale),
			height: Math.round(height * scale),
		};
		const canvas = new OffscreenCanvas(size.width, size.height);
		const context = canvas.getContext("2d", { willReadFrequently: true });
		if (!context) throw new Error("Canvas 2D is not available");

		const gif = createGif(size.width, size.height, fps);
		const times = frameTimes(range, fps);
		const sink = new CanvasSink(video, {
			...size,
			fit: "fill",
			poolSize: 1,
			decoderOptions: { hardwareAcceleration: hardwareFor({ width, height }) },
		});
		let done = 0;
		for await (const frame of sink.canvasesAtTimestamps(times)) {
			signal.throwIfAborted();
			if (frame) {
				context.drawImage(frame.canvas, 0, 0);
				gif.add(context.getImageData(0, 0, size.width, size.height).data);
			}
			onProgress(++done / times.length);
		}
		return gif.finish();
	});
}
