import { Button, Input, Label, TextField } from "@heroui/react";
import { ImagePlay, type LucideIcon, RotateCcw, Scissors } from "lucide-react";
import { type ReactNode, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { useSearchParams } from "react-router";
import { BatchTool } from "../components/BatchTool";
import { ClipEditor, type ClipSource } from "../components/ClipEditor";
import { Dropzone, type FileKind } from "../components/Dropzone";
import { KeepAlive } from "../components/KeepAlive";
import { ModeTabs } from "../components/ModeTabs";
import { FormatPicker, SelectPicker } from "../components/Options";
import { ResultBar } from "../components/ResultBar";
import { ToolPage } from "../components/ToolPage";
import type { Range } from "../lib/clip";
import { formatDuration } from "../lib/duration";
import { formatBytes, stripExtension } from "../lib/files";
import { useIncoming } from "../lib/incoming";
import {
	type AudioFormat,
	compressVideo,
	convertAudio,
	fitVideo,
	readMedia,
	trimMedia,
	type VideoFormat,
	type VideoLevel,
	videoToGif,
} from "../lib/media";
import { MEDIA_KIND, VIDEO_KIND } from "../lib/mediaKind";
import { type Job, useJob } from "../lib/useJob";
import { useOutput } from "../lib/useOutput";
import { VIDEO_MODES, VIDEO_TOOL, type VideoMode } from "../tools";

const SHORT_SIDES = {
	original: Number.POSITIVE_INFINITY,
	"1080": 1080,
	"720": 720,
	"480": 480,
};

type Resolution = keyof typeof SHORT_SIDES;

const KBPS = { mp3: ["128", "192", "320"], m4a: ["96", "128", "192"] };

function Compress({ toolbar }: { toolbar: ReactNode }) {
	const intl = useIntl();
	const t = (id: string) => intl.formatMessage({ id });
	const [format, setFormat] = useState<VideoFormat>("mp4");
	const [level, setLevel] = useState<VideoLevel | "limit">("recommended");
	const [limit, setLimit] = useState("16");
	const [resolution, setResolution] = useState<Resolution>("original");
	const [sound, setSound] = useState<"keep" | "remove">("keep");

	return (
		<ToolPage
			tool={VIDEO_TOOL}
			toolbar={toolbar}
			optionsHint="options.appliesToNew"
			options={
				<>
					<FormatPicker
						value={format}
						onChange={setFormat}
						options={[
							{ id: "mp4", label: "MP4" },
							{ id: "webm", label: "WEBM" },
						]}
					/>
					<div className="flex flex-col gap-2">
						<SelectPicker
							labelId="compress.level"
							value={level}
							onChange={setLevel}
							options={[
								{ id: "original", label: t("video.level.original") },
								{ id: "light", label: t("compress.level.light") },
								{ id: "recommended", label: t("compress.level.recommended") },
								{ id: "strong", label: t("compress.level.strong") },
								{ id: "limit", label: t("video.level.limit") },
							]}
						/>
						<p className="text-muted text-xs">
							<FormattedMessage id={`video.level.${level}.hint`} />
						</p>
					</div>
					{level === "limit" && (
						<TextField value={limit} onChange={setLimit} type="number">
							<Label>
								<FormattedMessage id="video.limit" />
							</Label>
							<Input min={1} />
						</TextField>
					)}
					<SelectPicker
						labelId="video.resolution"
						value={resolution}
						onChange={setResolution}
						options={[
							{ id: "original", label: t("options.format.original") },
							{ id: "1080", label: "1080p" },
							{ id: "720", label: "720p" },
							{ id: "480", label: "480p" },
						]}
					/>
					<FormatPicker
						labelId="video.sound"
						value={sound}
						onChange={setSound}
						options={[
							{ id: "keep", label: t("video.sound.keep") },
							{ id: "remove", label: t("video.sound.remove") },
						]}
					/>
				</>
			}
		>
			<BatchTool
				kind={VIDEO_KIND}
				zipName="shapeshift-videos.zip"
				process={async (file, job) => {
					const options = {
						format,
						shortSide: SHORT_SIDES[resolution],
						sound: sound === "keep",
					};
					return [
						{
							blob:
								level === "limit"
									? await fitVideo(
											file,
											Number(limit) * 1024 * 1024,
											options,
											job,
										)
									: await compressVideo(file, level, options, job),
							name: `${stripExtension(file.name)}.${format}`,
						},
					];
				}}
			/>
		</ToolPage>
	);
}

function ToAudio({ toolbar }: { toolbar: ReactNode }) {
	const [format, setFormat] = useState<AudioFormat>("mp3");
	const [kbps, setKbps] = useState("192");

	const changeFormat = (next: AudioFormat) => {
		setFormat(next);
		if (next !== "wav" && !KBPS[next].includes(kbps)) setKbps("192");
	};

	return (
		<ToolPage
			tool={VIDEO_TOOL}
			toolbar={toolbar}
			optionsHint="options.appliesToNew"
			options={
				<>
					<FormatPicker
						value={format}
						onChange={changeFormat}
						options={[
							{ id: "mp3", label: "MP3" },
							{ id: "m4a", label: "M4A" },
							{ id: "wav", label: "WAV" },
						]}
					/>
					{format === "wav" ? (
						<p className="text-muted text-xs">
							<FormattedMessage id="video.wav.hint" />
						</p>
					) : (
						<FormatPicker
							labelId="video.bitrate"
							value={kbps}
							onChange={setKbps}
							options={KBPS[format].map((id) => ({ id, label: id }))}
						/>
					)}
				</>
			}
		>
			<BatchTool
				kind={MEDIA_KIND}
				zipName="shapeshift-audio.zip"
				sizesComparable={false}
				process={async (file, job) => [
					{
						blob: await convertAudio(
							file,
							{ format, bitrate: Number(kbps) * 1000 },
							job,
						),
						name: `${stripExtension(file.name)}.${format}`,
					},
				]}
			/>
		</ToolPage>
	);
}

// Opens one file, picks a part of it, and makes a new file out of that.
function ClipTool({
	kind,
	selectFirst = Number.POSITIVE_INFINITY,
	actionId,
	icon: Icon,
	make,
}: {
	kind: FileKind;
	// How many seconds are selected to begin with.
	selectFirst?: number;
	actionId: string;
	icon: LucideIcon;
	make: (file: File, range: Range, job: Job) => Promise<File>;
}) {
	const [source, setSource] = useState<ClipSource>();
	const [range, setRange] = useState<Range>({ start: 0, end: 0 });
	const [output, setOutput] = useOutput();
	const { run, cancel, progress, error, clearError } = useJob();

	const close = () => {
		cancel();
		clearError();
		setOutput(undefined);
		if (source) URL.revokeObjectURL(source.url);
		setSource(undefined);
	};

	const load = async ([file]: File[]) => {
		if (!file) return;
		close();
		const info = await run(() => readMedia(file));
		if (!info) return;
		setRange({ start: 0, end: Math.min(info.duration, selectFirst) });
		setSource({ ...info, file, url: URL.createObjectURL(file) });
	};

	useIncoming(kind.matches, load);

	if (!source) {
		return (
			<>
				<Dropzone kind={kind} onFiles={load} single />
				{error && <p className="text-center text-danger text-sm">{error}</p>}
			</>
		);
	}

	const start = async () => {
		setOutput(undefined);
		const file = await run((job) => make(source.file, range, job));
		if (file) setOutput(file);
	};

	return (
		<section className="overflow-hidden rounded-xl border border-border bg-surface">
			<div className="flex flex-wrap items-center justify-between gap-4 border-separator border-b p-5">
				<div className="flex min-w-0 flex-col gap-1">
					<p className="truncate font-medium">{source.file.name}</p>
					<p className="font-mono text-muted text-xs">
						{formatDuration(source.duration)}
						{source.width && ` · ${source.width} × ${source.height}`}
						{" · "}
						{formatBytes(source.file.size)}
					</p>
				</div>
				<Button variant="ghost" size="sm" onPress={close}>
					<RotateCcw size={16} />
					<FormattedMessage id="combine.clear" />
				</Button>
			</div>
			<ClipEditor
				key={source.url}
				source={source}
				range={range}
				onChange={(next) => {
					setOutput(undefined);
					setRange(next);
				}}
			/>
			{output?.file.type === "image/gif" && (
				<div className="grid place-items-center border-separator border-t p-5">
					<img
						src={output.url}
						alt={output.file.name}
						className="max-h-[26rem] max-w-full"
					/>
				</div>
			)}
			<ResultBar
				output={output}
				progress={progress}
				onCancel={cancel}
				error={error}
			>
				<Button
					variant={output ? "outline" : "primary"}
					className="font-semibold"
					onPress={start}
				>
					<Icon size={16} />
					<FormattedMessage id={actionId} />
				</Button>
			</ResultBar>
		</section>
	);
}

function Trim({ toolbar }: { toolbar: ReactNode }) {
	const intl = useIntl();
	const [cut, setCut] = useState<"exact" | "fast">("exact");

	return (
		<ToolPage
			tool={VIDEO_TOOL}
			toolbar={toolbar}
			options={
				<div className="flex flex-col gap-2">
					<FormatPicker
						labelId="video.cut"
						value={cut}
						onChange={setCut}
						options={[
							{
								id: "exact",
								label: intl.formatMessage({ id: "video.cut.exact" }),
							},
							{
								id: "fast",
								label: intl.formatMessage({ id: "video.cut.fast" }),
							},
						]}
					/>
					<p className="text-muted text-xs">
						<FormattedMessage id={`video.cut.${cut}.hint`} />
					</p>
				</div>
			}
		>
			<ClipTool
				kind={MEDIA_KIND}
				actionId="video.mode.trim"
				icon={Scissors}
				make={async (file, range, job) => {
					const blob = await trimMedia(
						file,
						{ ...range, exact: cut === "exact" },
						job,
					);
					const name = stripExtension(file.name);
					const extension = file.name.slice(name.length);
					return new File([blob], `${name}-trimmed${extension}`, {
						type: blob.type,
					});
				}}
			/>
		</ToolPage>
	);
}

function ToGif({ toolbar }: { toolbar: ReactNode }) {
	const [longSide, setLongSide] = useState("480");
	const [fps, setFps] = useState("15");

	return (
		<ToolPage
			tool={VIDEO_TOOL}
			toolbar={toolbar}
			options={
				<>
					<FormatPicker
						labelId="video.gif.size"
						value={longSide}
						onChange={setLongSide}
						options={["320", "480", "640"].map((id) => ({
							id,
							label: `${id} px`,
						}))}
					/>
					<FormatPicker
						labelId="video.gif.fps"
						value={fps}
						onChange={setFps}
						options={["10", "15", "25"].map((id) => ({ id, label: id }))}
					/>
					<p className="text-muted text-xs">
						<FormattedMessage id="video.gif.hint" />
					</p>
				</>
			}
		>
			<ClipTool
				kind={VIDEO_KIND}
				selectFirst={5}
				actionId="video.mode.gif"
				icon={ImagePlay}
				make={async (file, range, job) => {
					const blob = await videoToGif(
						file,
						{ range, longSide: Number(longSide), fps: Number(fps) },
						job,
					);
					return new File([blob], `${stripExtension(file.name)}.gif`, {
						type: blob.type,
					});
				}}
			/>
		</ToolPage>
	);
}

export function VideoPage() {
	const intl = useIntl();
	// The mode lives in the URL so opened files can link to one.
	const [params, setParams] = useSearchParams();
	const mode: VideoMode =
		VIDEO_MODES.find((entry) => entry.id === params.get("mode"))?.id ??
		"compress";

	const toolbar = (
		<ModeTabs
			label={intl.formatMessage({ id: "tool.video.name" })}
			value={mode}
			onChange={(next: VideoMode) =>
				setParams({ mode: next }, { replace: true })
			}
			modes={VIDEO_MODES}
		/>
	);

	return (
		<KeepAlive
			active={mode}
			render={(mode) => {
				if (mode === "compress") return <Compress toolbar={toolbar} />;
				if (mode === "trim") return <Trim toolbar={toolbar} />;
				if (mode === "audio") return <ToAudio toolbar={toolbar} />;
				return <ToGif toolbar={toolbar} />;
			}}
		/>
	);
}
