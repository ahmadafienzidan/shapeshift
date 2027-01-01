import { Button, Spinner } from "@heroui/react";
import {
	Circle,
	type LucideIcon,
	MicOff,
	Pause,
	Play,
	Square,
	Trash2,
	Webcam,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { useSearchParams } from "react-router";
import { KeepAlive } from "../components/KeepAlive";
import { ModeTabs } from "../components/ModeTabs";
import { FormatPicker } from "../components/Options";
import { Progress, ResultBar } from "../components/ResultBar";
import { ToolPage } from "../components/ToolPage";
import { formatDuration } from "../lib/duration";
import type { CaptureOptions } from "../lib/recorder";
import type { Output } from "../lib/useOutput";
import { type Clock, elapsed, useRecorder } from "../lib/useRecorder";
import { RECORD_MODES, RECORD_TOOL, type RecordMode } from "../tools";

// Phones cannot share their screen.
const MODES = RECORD_MODES.filter(
	(mode) =>
		mode.id !== "screen" ||
		navigator.mediaDevices?.getDisplayMedia !== undefined,
);

const ICONS = Object.fromEntries(
	RECORD_MODES.map((mode) => [mode.id, mode.icon]),
) as Record<RecordMode, LucideIcon>;

const EXTENSIONS: Record<string, string> = {
	"video/mp4": "mp4",
	"video/webm": "webm",
	"audio/mp4": "m4a",
	"audio/ogg": "ogg",
	"audio/webm": "webm",
};

function OnOffPicker({
	labelId,
	value,
	onChange,
}: {
	labelId: string;
	value: boolean;
	onChange: (value: boolean) => void;
}) {
	const intl = useIntl();
	return (
		<FormatPicker
			labelId={labelId}
			value={value ? "on" : "off"}
			onChange={(next) => onChange(next === "on")}
			options={[
				{ id: "on", label: intl.formatMessage({ id: "record.on" }) },
				{ id: "off", label: intl.formatMessage({ id: "record.off" }) },
			]}
		/>
	);
}

function Preview({
	stream,
	mirrored,
}: {
	stream: MediaStream;
	mirrored: boolean;
}) {
	const video = useRef<HTMLVideoElement>(null);

	useEffect(() => {
		if (video.current) video.current.srcObject = stream;
	}, [stream]);

	return (
		<video
			ref={video}
			muted
			autoPlay
			playsInline
			className={`max-h-[26rem] w-full bg-ink ${mirrored ? "-scale-x-100" : ""}`}
		/>
	);
}

// Shows that sound comes in, before a long recording turns out to be silent.
function SoundLevel({ stream }: { stream: MediaStream }) {
	const intl = useIntl();
	const bar = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const context = new AudioContext();
		const analyser = context.createAnalyser();
		context.createMediaStreamSource(stream).connect(analyser);
		const samples = new Float32Array(analyser.fftSize);
		const timer = setInterval(() => {
			analyser.getFloatTimeDomainData(samples);
			const loudest = samples.reduce(
				(peak, sample) => Math.max(peak, Math.abs(sample)),
				0,
			);
			if (bar.current) {
				bar.current.style.width = `${Math.min(1, Math.sqrt(loudest)) * 100}%`;
			}
		}, 60);
		return () => {
			clearInterval(timer);
			void context.close();
		};
	}, [stream]);

	return (
		<div
			role="img"
			aria-label={intl.formatMessage({ id: "record.level" })}
			className="h-1.5 w-28 overflow-hidden rounded-full bg-default"
		>
			<div ref={bar} className="h-full w-0 bg-success transition-[width]" />
		</div>
	);
}

function Timer({ clock }: { clock: Clock }) {
	const [now, setNow] = useState(() => performance.now());

	useEffect(() => {
		if (clock.since === undefined) return;
		const timer = setInterval(() => setNow(performance.now()), 250);
		return () => clearInterval(timer);
	}, [clock]);

	return (
		<span className="font-mono text-2xl tabular-nums">
			{formatDuration(Math.floor(elapsed(clock, now) / 1000), 0)}
		</span>
	);
}

function Recorder({ mode, toolbar }: { mode: RecordMode; toolbar: ReactNode }) {
	const intl = useIntl();
	const t = (id: string) => intl.formatMessage({ id });
	const [options, setOptions] = useState<CaptureOptions>({
		mode,
		systemSound: true,
		microphone: mode === "camera",
		facing: "user",
	});
	const [takes, setTakes] = useState<Output[]>([]);

	const { capture, clock, progress, error, open, close, start, ...recorder } =
		useRecorder((recorded) => {
			const time = new Date().toLocaleString("sv-SE").replaceAll(":", ".");
			const name = intl.formatMessage({ id: "record.fileName" }, { time });
			const file = new File(
				[recorded],
				`${name}.${EXTENSIONS[recorded.type]}`,
				{ type: recorded.type },
			);
			const url = URL.createObjectURL(file);
			setTakes((current) => [{ file, url }, ...current]);
		});

	const busy = progress !== undefined;
	const change = (patch: Partial<CaptureOptions>) => {
		const next = { ...options, ...patch };
		setOptions(next);
		// A camera that is on, or about to be, switches to the new options.
		if (mode === "camera" && !clock && (capture || busy)) void open(next);
	};

	const begin = async () => {
		const opened = await open(options);
		if (opened && mode !== "camera") await start(opened);
	};

	const remove = (take: Output) => {
		URL.revokeObjectURL(take.url);
		setTakes((current) => current.filter((item) => item !== take));
	};

	const Icon = ICONS[mode];
	const hasSound = capture && capture.stream.getAudioTracks().length > 0;
	const hasPreview =
		capture &&
		capture.stream.getVideoTracks().length > 0 &&
		// A screen that shows its own recording would repeat itself forever.
		capture.main.getSettings().displaySurface !== "monitor";
	const status = !clock
		? "ready"
		: busy
			? "saving"
			: clock.since === undefined
				? "paused"
				: "recording";

	return (
		<ToolPage
			tool={RECORD_TOOL}
			toolbar={toolbar}
			optionsHint="record.optionsHint"
			options={
				mode !== "sound" && (
					<>
						{mode === "screen" && (
							<OnOffPicker
								labelId="record.systemSound"
								value={options.systemSound}
								onChange={(systemSound) => change({ systemSound })}
							/>
						)}
						<OnOffPicker
							labelId="record.microphone"
							value={options.microphone}
							onChange={(microphone) => change({ microphone })}
						/>
						{mode === "camera" && navigator.maxTouchPoints > 0 && (
							<FormatPicker
								labelId="record.camera"
								value={options.facing}
								onChange={(facing) => change({ facing })}
								options={[
									{ id: "user", label: t("record.camera.front") },
									{ id: "environment", label: t("record.camera.back") },
								]}
							/>
						)}
					</>
				)
			}
		>
			{capture ? (
				<section className="overflow-hidden rounded-xl border border-border bg-surface">
					{hasPreview && (
						<Preview
							stream={capture.stream}
							mirrored={mode === "camera" && options.facing === "user"}
						/>
					)}
					<div className="flex flex-col gap-2 p-5">
						<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
							<p className="eyebrow flex items-center gap-2 text-muted">
								<span
									className={`size-2.5 rounded-full ${
										status === "recording"
											? "animate-pulse bg-danger"
											: "bg-default"
									}`}
								/>
								<FormattedMessage id={`record.${status}`} />
							</p>
							{clock && <Timer clock={clock} />}
							{hasSound ? (
								<SoundLevel stream={capture.stream} />
							) : (
								<p className="flex items-center gap-1.5 text-muted text-sm">
									<MicOff size={14} />
									<FormattedMessage id="record.noSound" />
								</p>
							)}
						</div>
						{clock && (
							<p className="text-muted text-xs">
								<FormattedMessage id="record.keepsGoing" />
							</p>
						)}
					</div>
					{status === "saving" && <Progress value={progress ?? 0} />}
					<div className="flex flex-wrap justify-end gap-2 border-separator border-t bg-surface-secondary p-5">
						{clock ? (
							<>
								<Button
									variant="outline"
									isDisabled={busy}
									onPress={
										clock.since === undefined ? recorder.resume : recorder.pause
									}
								>
									{clock.since === undefined ? (
										<Play size={16} />
									) : (
										<Pause size={16} />
									)}
									<FormattedMessage
										id={
											clock.since === undefined
												? "record.resume"
												: "record.pause"
										}
									/>
								</Button>
								<Button
									variant="primary"
									className="font-semibold"
									isDisabled={busy}
									onPress={recorder.finish}
								>
									{busy ? (
										<Spinner size="sm" color="current" />
									) : (
										<Square size={16} />
									)}
									<FormattedMessage id="record.stop" />
								</Button>
							</>
						) : (
							<>
								<Button variant="ghost" onPress={close}>
									<FormattedMessage id="record.cameraOff" />
								</Button>
								<Button
									variant="primary"
									className="font-semibold"
									isDisabled={busy}
									onPress={() => start(capture)}
								>
									<Circle size={16} className="fill-current" />
									<FormattedMessage id="record.start" />
								</Button>
							</>
						)}
					</div>
				</section>
			) : (
				<section className="relative flex flex-col items-center gap-5 overflow-hidden rounded-xl border border-border border-dashed bg-surface px-6 py-16 text-center">
					<div className="pointer-events-none absolute inset-0 grid-backdrop [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
					<div className="relative grid size-14 place-items-center rounded bg-coral text-ink">
						<Icon size={24} />
					</div>
					<div className="relative flex max-w-md flex-col gap-2">
						<p className="headline text-3xl">
							<FormattedMessage id={`record.${mode}.title`} />
						</p>
						<p className="text-muted text-sm">
							<FormattedMessage id={`record.${mode}.hint`} />
						</p>
					</div>
					<Button
						variant="primary"
						className="relative font-semibold"
						isDisabled={busy}
						onPress={begin}
					>
						{mode === "camera" ? (
							<Webcam size={18} />
						) : (
							<Circle size={18} className="fill-current" />
						)}
						<FormattedMessage
							id={mode === "camera" ? "record.cameraOn" : "record.start"}
						/>
					</Button>
					{error && <p className="relative text-danger text-sm">{error}</p>}
				</section>
			)}

			{takes.map((take) => (
				<section
					key={take.url}
					className="overflow-hidden rounded-xl border border-border bg-surface"
				>
					{/* biome-ignore lint/a11y/useMediaCaption: it is the user's own recording */}
					<video
						src={take.url}
						controls
						playsInline
						className={
							mode === "sound" ? "h-16 w-full" : "max-h-[26rem] w-full bg-ink"
						}
					/>
					<ResultBar output={take}>
						<Button variant="ghost" onPress={() => remove(take)}>
							<Trash2 size={16} />
							<FormattedMessage id="record.delete" />
						</Button>
					</ResultBar>
				</section>
			))}
		</ToolPage>
	);
}

export function RecordPage() {
	const intl = useIntl();
	const [params, setParams] = useSearchParams();
	const [first] = MODES as [(typeof MODES)[number]];
	const active = MODES.find(({ id }) => id === params.get("mode")) ?? first;

	const toolbar = (
		<ModeTabs
			label={intl.formatMessage({ id: "tool.record.name" })}
			value={active.id}
			onChange={(next: RecordMode) =>
				setParams({ mode: next }, { replace: true })
			}
			modes={MODES}
		/>
	);

	return (
		<KeepAlive
			active={active.id}
			render={(mode) => <Recorder mode={mode} toolbar={toolbar} />}
		/>
	);
}
