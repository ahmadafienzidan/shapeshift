import { Button, Input, Label, Slider, TextField } from "@heroui/react";
import {
	ArrowLeftToLine,
	ArrowRightToLine,
	Camera,
	CirclePlay,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import {
	dragged,
	lastStep,
	type Range,
	STEP,
	withEnd,
	withStart,
} from "../lib/clip";
import { formatDuration, parseDuration } from "../lib/duration";
import { downloadBlob, stripExtension } from "../lib/files";
import { filmstrip, type MediaInfo } from "../lib/media";

export type ClipSource = MediaInfo & { file: File; url: string };

function TimeField({
	labelId,
	value,
	onChange,
}: {
	labelId: string;
	value: number;
	onChange: (value: number) => void;
}) {
	const [draft, setDraft] = useState<string>();

	const commit = () => {
		const time = draft && parseDuration(draft);
		setDraft(undefined);
		if (typeof time === "number") onChange(time);
	};

	return (
		<TextField
			value={draft ?? formatDuration(value, 2)}
			onChange={setDraft}
			onBlur={commit}
			onKeyDown={(event) => event.key === "Enter" && commit()}
			className="w-28"
		>
			<Label>
				<FormattedMessage id={labelId} />
			</Label>
			<Input className="font-mono" />
		</TextField>
	);
}

// Pictures from along the video, with the part that is cut off dimmed.
function Filmstrip({ source, range }: { source: ClipSource; range: Range }) {
	const [url, setUrl] = useState<string>();

	useEffect(() => {
		let current: string | undefined;
		let stale = false;
		void filmstrip(source.file).then((strip) => {
			if (stale) return;
			current = URL.createObjectURL(strip);
			setUrl(current);
		});
		return () => {
			stale = true;
			if (current) URL.revokeObjectURL(current);
		};
	}, [source.file]);

	const percent = (time: number) => `${(time / source.duration) * 100}%`;
	return (
		<div className="relative mx-3 h-12 overflow-hidden rounded bg-default">
			{url && <img src={url} alt="" className="size-full" />}
			<div
				className="absolute inset-y-0 left-0 bg-surface/80"
				style={{ width: percent(range.start) }}
			/>
			<div
				className="absolute inset-y-0 right-0 bg-surface/80"
				style={{ width: percent(source.duration - range.end) }}
			/>
		</div>
	);
}

// Plays a video or sound file and picks a part of it.
export function ClipEditor({
	source,
	range,
	onChange,
}: {
	source: ClipSource;
	range: Range;
	onChange: (range: Range) => void;
}) {
	const intl = useIntl();
	const t = (id: string) => intl.formatMessage({ id });
	const player = useRef<HTMLVideoElement>(null);
	const stopTimer = useRef<number>(undefined);
	const [playable, setPlayable] = useState(true);
	const isVideo = source.width !== undefined;

	// Pages stay mounted when another tool is opened, and would keep playing.
	useEffect(() => {
		const video = player.current;
		return () => video?.pause();
	}, []);

	const seek = (video: HTMLVideoElement, time: number) => {
		clearTimeout(stopTimer.current);
		video.pause();
		video.currentTime = time;
	};

	const change = (next: Range) => {
		onChange(next);
		if (!player.current) return;
		seek(
			player.current,
			next.start === range.start ? next.end - STEP : next.start,
		);
	};

	const now = () => player.current?.currentTime ?? 0;

	const playSelection = async () => {
		const video = player.current;
		if (!video) return;
		seek(video, range.start);
		await video.play();
		const stopAtEnd = () => {
			if (video.paused) return;
			const left = range.end - video.currentTime;
			if (left <= 0) return video.pause();
			stopTimer.current = window.setTimeout(
				stopAtEnd,
				(left * 1000) / video.playbackRate,
			);
		};
		stopAtEnd();
	};

	const saveFrame = async () => {
		const video = player.current;
		if (!video) return;
		const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight);
		canvas.getContext("2d")?.drawImage(video, 0, 0);
		const time = formatDuration(video.currentTime).replaceAll(":", ".");
		downloadBlob(
			await canvas.convertToBlob(),
			`${stripExtension(source.file.name)} ${time}.png`,
		);
	};

	return (
		<>
			{playable ? (
				// biome-ignore lint/a11y/useMediaCaption: it is the user's own file
				<video
					ref={player}
					src={source.url}
					controls
					playsInline
					onError={() => setPlayable(false)}
					className={isVideo ? "max-h-[26rem] w-full bg-ink" : "h-16 w-full"}
				/>
			) : (
				<p className="border-separator border-b p-5 text-muted text-sm">
					<FormattedMessage id="clip.notPlayable" />
				</p>
			)}
			<div className="flex flex-col gap-5 p-5">
				<div className="flex flex-col gap-2">
					{isVideo && <Filmstrip source={source} range={range} />}
					<Slider
						aria-label={t("clip.selection")}
						value={[range.start, range.end]}
						onChange={(values) =>
							change(dragged(range, values as number[], source.duration))
						}
						minValue={0}
						maxValue={lastStep(source.duration)}
						step={STEP}
					>
						<Slider.Track>
							<Slider.Fill />
							<Slider.Thumb index={0} aria-label={t("clip.start")} />
							<Slider.Thumb index={1} aria-label={t("clip.end")} />
						</Slider.Track>
					</Slider>
				</div>
				<div className="flex flex-wrap items-end justify-between gap-4">
					<div className="flex items-end gap-3">
						<TimeField
							labelId="clip.start"
							value={range.start}
							onChange={(time) =>
								change(withStart(range, time, source.duration))
							}
						/>
						<TimeField
							labelId="clip.end"
							value={range.end}
							onChange={(time) => change(withEnd(range, time, source.duration))}
						/>
						<p className="pb-2 font-mono text-muted text-sm">
							<FormattedMessage
								id="clip.length"
								values={{ length: formatDuration(range.end - range.start, 2) }}
							/>
						</p>
					</div>
					{playable && (
						<div className="flex flex-wrap gap-2">
							<Button
								variant="outline"
								size="sm"
								onPress={() =>
									onChange(withStart(range, now(), source.duration))
								}
							>
								<ArrowLeftToLine size={16} />
								<FormattedMessage id="clip.startHere" />
							</Button>
							<Button
								variant="outline"
								size="sm"
								onPress={() => onChange(withEnd(range, now(), source.duration))}
							>
								<ArrowRightToLine size={16} />
								<FormattedMessage id="clip.endHere" />
							</Button>
							<Button variant="outline" size="sm" onPress={playSelection}>
								<CirclePlay size={16} />
								<FormattedMessage id="clip.play" />
							</Button>
							{isVideo && (
								<Button variant="outline" size="sm" onPress={saveFrame}>
									<Camera size={16} />
									<FormattedMessage id="clip.saveFrame" />
								</Button>
							)}
						</div>
					)}
				</div>
			</div>
		</>
	);
}
