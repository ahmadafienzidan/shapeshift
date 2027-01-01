import { useRef, useState } from "react";
import { useIntl } from "react-intl";

// What long work gets to report how far along it is and to learn that it was
// canceled.
export type Job = {
	onProgress: (progress: number) => void;
	signal: AbortSignal;
};

// Runs one job at a time and keeps its progress and error for display. Errors
// whose id (by default, whose message) is a translated message are shown as
// that; anything else is shown as the browser reported it.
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
		controller.current = new AbortController();
		const { signal } = controller.current;
		setError(undefined);
		setProgress(0);
		try {
			return await work({
				signal,
				onProgress: (next) => setProgress(Math.floor(next * 100) / 100),
			});
		} catch (caught) {
			if (signal.aborted) return;
			const id = errorId(caught);
			setError(
				id && id in intl.messages ? intl.formatMessage({ id }) : String(caught),
			);
		} finally {
			setProgress(undefined);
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
