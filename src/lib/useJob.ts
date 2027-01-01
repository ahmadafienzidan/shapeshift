import { useRef, useState } from "react";
import { useIntl } from "react-intl";

// What long work gets to report how far along it is and to learn that it was
// canceled.
export type Job = {
	onProgress: (progress: number) => void;
	signal: AbortSignal;
};

// Runs one job at a time and keeps its progress and error for display. A
// canceled job returns nothing, even if it finishes after all. Errors whose id
// (by default, whose message) is a translated message are shown as that;
// anything else is shown as the browser reported it.
export function useJob(
	errorId: (error: unknown) => string | undefined = (error) =>
		(error as Error).message,
) {
	const intl = useIntl();
	const [progress, setProgress] = useState<number>();
	const [error, setError] = useState<string>();
	const controller = useRef<AbortController>(undefined);

	const run = async <T>(
		work: (job: Job) => Promise<T>,
	): Promise<T | undefined> => {
		const own = new AbortController();
		const { signal } = own;
		controller.current = own;
		setError(undefined);
		setProgress(0);
		try {
			const result = await work({
				signal,
				onProgress: (next) => {
					if (!signal.aborted) setProgress(Math.floor(next * 100) / 100);
				},
			});
			return signal.aborted ? undefined : result;
		} catch (caught) {
			if (signal.aborted) return;
			const id = errorId(caught);
			setError(
				id && id in intl.messages ? intl.formatMessage({ id }) : String(caught),
			);
		} finally {
			if (controller.current === own) setProgress(undefined);
		}
	};

	return {
		run,
		cancel: () => controller.current?.abort(),
		progress,
		error,
		clearError: () => setError(undefined),
	};
}
