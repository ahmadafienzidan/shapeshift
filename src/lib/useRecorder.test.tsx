// @vitest-environment jsdom
import { Activity, act } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type CaptureOptions, openCapture, startRecording } from "./recorder";
import { type Clock, elapsed, useElapsed, useRecorder } from "./useRecorder";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("./recorder", () => ({
	findEncoders: vi.fn(),
	openCapture: vi.fn(),
	startRecording: vi.fn(),
}));

const OPTIONS: CaptureOptions = {
	mode: "camera",
	systemSound: true,
	microphone: true,
	facing: "user",
};

const RECORDED = new Blob(["recorded"]);

let recorder: ReturnType<typeof useRecorder>;
let time: number;
let root: ReturnType<typeof createRoot>;
const onRecorded = vi.fn();

function Harness() {
	recorder = useRecorder(onRecorded);
	return null;
}

function Stopwatch({ clock }: { clock: Clock }) {
	time = useElapsed(clock);
	return null;
}

const show = (mode: "visible" | "hidden", child = <Harness />) =>
	act(() =>
		root.render(
			<IntlProvider locale="en" messages={{ "record.error.Lost": "Lost it." }}>
				<Activity mode={mode}>{child}</Activity>
			</IntlProvider>,
		),
	);

function fakeCapture() {
	return {
		stream: {} as MediaStream,
		main: {} as MediaStreamTrack,
		release: vi.fn(),
	};
}

function fakeRecording() {
	let fail: (error: unknown) => void = () => {};
	return {
		pause: vi.fn(),
		resume: vi.fn(),
		stop: vi.fn(async () => RECORDED),
		failed: new Promise<never>((_, reject) => {
			fail = reject;
		}),
		fail: (name: string) => fail(new DOMException("", name)),
	};
}

async function record() {
	const capture = fakeCapture();
	const recording = fakeRecording();
	vi.mocked(openCapture).mockResolvedValueOnce(capture);
	vi.mocked(startRecording).mockResolvedValueOnce(recording);
	await act(() => recorder.open(OPTIONS));
	await act(() => recorder.start(capture));
	return { capture, recording };
}

beforeEach(() => {
	onRecorded.mockClear();
	root = createRoot(document.createElement("div"));
	show("visible");
});

afterEach(() => act(() => root.unmount()));

it("counts the time without the pauses", () => {
	expect(elapsed({ before: 2000 }, 9000)).toBe(2000);
	expect(elapsed({ before: 2000, since: 9000 }, 9500)).toBe(2500);
});

it("shows the right time at once when its page is opened again", () => {
	vi.useFakeTimers();
	const clock = { before: 0, since: performance.now() };
	show("visible", <Stopwatch clock={clock} />);
	act(() => vi.advanceTimersByTime(1000));
	expect(time).toBe(1000);

	show("hidden", <Stopwatch clock={clock} />);
	act(() => vi.advanceTimersByTime(60_000));
	show("visible", <Stopwatch clock={clock} />);
	expect(time).toBe(61_000);
	vi.useRealTimers();
});

it("hands over the recording and turns everything off at the end", async () => {
	const { capture, recording } = await record();
	expect(recorder.clock?.since).toBeDefined();
	act(() => recorder.pause());
	expect(recorder.clock?.since).toBeUndefined();
	act(() => recorder.resume());
	expect(recorder.clock?.since).toBeDefined();

	await act(async () => recorder.finish?.());
	expect(recording.stop).toHaveBeenCalledOnce();
	expect(onRecorded).toHaveBeenCalledExactlyOnceWith(RECORDED);
	expect(capture.release).toHaveBeenCalled();
	expect(recorder.capture).toBeUndefined();
	expect(recorder.clock).toBeUndefined();
});

it("finishes when sharing is stopped from the browser", async () => {
	const { capture } = await record();
	await act(async () => capture.main.onended?.(new Event("ended")));
	expect(onRecorded).toHaveBeenCalledExactlyOnceWith(RECORDED);
	expect(recorder.capture).toBeUndefined();
});

it("keeps what was recorded until something went wrong", async () => {
	const { recording } = await record();
	await act(async () => recording.fail("Lost"));
	expect(onRecorded).toHaveBeenCalledExactlyOnceWith(RECORDED);
	expect(recorder.error).toBe("Lost it.");
});

it("turns the camera off when its page is hidden", async () => {
	const capture = fakeCapture();
	vi.mocked(openCapture).mockResolvedValueOnce(capture);
	await act(() => recorder.open(OPTIONS));
	show("hidden");
	expect(capture.release).toHaveBeenCalled();
	show("visible");
	expect(recorder.capture).toBeUndefined();
});

it("goes on recording while its page is hidden", async () => {
	const { capture } = await record();
	show("hidden");
	expect(capture.release).not.toHaveBeenCalled();
	show("visible");
	await act(async () => recorder.finish?.());
	expect(onRecorded).toHaveBeenCalledExactlyOnceWith(RECORDED);
});

it("turns off a camera that comes on after it was replaced", async () => {
	const [late, next] = [fakeCapture(), fakeCapture()];
	let comeOn = () => {};
	vi.mocked(openCapture)
		.mockReturnValueOnce(
			new Promise((resolve) => {
				comeOn = () => resolve(late);
			}),
		)
		.mockResolvedValueOnce(next);
	let opening: Promise<unknown> = Promise.resolve();
	act(() => {
		opening = recorder.open(OPTIONS);
	});
	await act(() => recorder.open({ ...OPTIONS, facing: "environment" }));
	await act(async () => {
		comeOn();
		await opening;
	});
	expect(late.release).toHaveBeenCalled();
	expect(next.release).not.toHaveBeenCalled();
	expect(recorder.capture).toBe(next);
});
