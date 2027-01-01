import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import {
	type Capture,
	type CaptureOptions,
	findEncoders,
	openCapture,
	type Recording,
	startRecording,
} from "./recorder";
import { useJob } from "./useJob";

// How long a recording has run: up to the last pause, and since when it has
// been running again.
export type Clock = { before: number; since?: number };

export const elapsed = ({ before, since }: Clock, now: number) =>
	before + (since === undefined ? 0 : Math.max(0, now - since));

export function useElapsed(clock: Clock) {
	const [now, setNow] = useState(() => performance.now());

	// The clock stands still while its page is hidden, and must not show that
	// time when the page is opened again.
	useLayoutEffect(() => {
		if (clock.since === undefined) return;
		const tick = () => setNow(performance.now());
		tick();
		const timer = setInterval(tick, 250);
		return () => clearInterval(timer);
	}, [clock]);

	return elapsed(clock, now);
}

type Session = {
	recording: Recording;
	clock: Clock;
	finish: () => Promise<void>;
};

const errorId = (error: unknown) => {
	const { name, message } = error as Error;
	return name === "Error" ? message : `record.error.${name}`;
};

const askToStay = (event: BeforeUnloadEvent) => event.preventDefault();

// Everything here is set up outside of effects, because a recording goes on
// while its page is hidden, which cleans up effects.
export function useRecorder(onRecorded: (recorded: Blob) => void) {
	const { run, cancel, progress, error } = useJob(errorId);
	const [capture, setCapture] = useState<Capture>();
	const [session, setSession] = useState<Session>();

	const close = () => {
		cancel();
		capture?.release();
		setCapture(undefined);
	};

	const open = async (options: CaptureOptions) => {
		close();
		const opened = await run(async ({ signal }) => {
			const capture = await openCapture(options);
			if (signal.aborted) capture?.release();
			return capture;
		});
		if (!opened) return;
		setCapture(opened);
		opened.main.onended = () => {
			cancel();
			opened.release();
			setCapture(undefined);
		};
		return opened;
	};

	const start = async (opened: Capture) => {
		const recording = await run(({ signal }) =>
			startRecording(opened.stream, signal),
		);
		if (!recording) {
			opened.release();
			setCapture(undefined);
			return;
		}

		// Phones turn their screen off after a while, and the camera with it. This
		// asks them not to, which they may refuse, such as when the battery is low.
		const awake = navigator.wakeLock?.request("screen").catch(() => undefined);
		window.addEventListener("beforeunload", askToStay);

		let finished = false;
		const finish = async (failure?: unknown) => {
			if (finished) return;
			finished = true;
			const recorded = await run((job) => recording.stop(job));
			window.removeEventListener("beforeunload", askToStay);
			void awake?.then((lock) => lock?.release());
			opened.release();
			setCapture(undefined);
			setSession(undefined);
			if (recorded) onRecorded(recorded);
			if (failure) await run(() => Promise.reject(failure));
		};
		opened.main.onended = () => finish();
		recording.failed.catch(finish);
		setSession({
			recording,
			clock: { before: 0, since: performance.now() },
			finish: () => finish(),
		});
	};

	const setClock = (clock: Clock) =>
		setSession((current) => current && { ...current, clock });

	const pause = () => {
		if (!session) return;
		session.recording.pause();
		setClock({ before: elapsed(session.clock, performance.now()) });
	};

	const resume = () => {
		if (!session) return;
		session.recording.resume();
		setClock({ before: session.clock.before, since: performance.now() });
	};

	// Asked early, so that it is known by the time a recording starts.
	useEffect(() => void findEncoders(), []);

	// The camera must not stay on behind another page, unless it is recording.
	const leave = useEffectEvent(() => {
		if (session) return;
		close();
	});
	useEffect(() => () => leave(), []);

	return {
		capture,
		clock: session?.clock,
		progress,
		error,
		open,
		close,
		start,
		pause,
		resume,
		finish: session?.finish,
	};
}
