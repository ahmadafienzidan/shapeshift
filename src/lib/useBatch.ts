import { useCallback, useRef, useState } from "react";
import type { Job } from "./useJob";

export type BatchOutput = { blob: Blob; name: string };

export type BatchResult = BatchOutput & { url: string };

export type BatchItem = {
	id: string;
	file: File;
	controller: AbortController;
	status: "queued" | "processing" | "done" | "error";
	progress?: number;
	results: BatchResult[];
	error?: string;
};

export type Processor = (file: File, job: Job) => Promise<BatchOutput[]>;

export function useBatch() {
	const [items, setItems] = useState<BatchItem[]>([]);
	const queue = useRef(Promise.resolve());

	const update = useCallback((id: string, patch: Partial<BatchItem>) => {
		setItems((current) =>
			current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
		);
	}, []);

	const add = useCallback(
		(files: File[], process: Processor) => {
			const added: BatchItem[] = files.map((file) => ({
				id: crypto.randomUUID(),
				file,
				controller: new AbortController(),
				status: "queued",
				results: [],
			}));
			setItems((current) => [...current, ...added]);

			for (const item of added) {
				const { signal } = item.controller;
				let shown = 0;
				const onProgress = (next: number) => {
					const progress = Math.floor(next * 100) / 100;
					if (progress === shown) return;
					shown = progress;
					update(item.id, { progress });
				};
				queue.current = queue.current.then(async () => {
					if (signal.aborted) return;
					update(item.id, { status: "processing" });
					try {
						const outputs = await process(item.file, { signal, onProgress });
						if (signal.aborted) return;
						const results = outputs.map((output) => ({
							...output,
							url: URL.createObjectURL(output.blob),
						}));
						update(item.id, { status: "done", results });
					} catch (error) {
						update(item.id, { status: "error", error: String(error) });
					}
				});
			}
		},
		[update],
	);

	const cancel = useCallback((canceled: BatchItem) => {
		canceled.controller.abort();
		setItems((current) => current.filter((item) => item.id !== canceled.id));
	}, []);

	const clear = useCallback(() => {
		setItems((current) => {
			for (const item of current) {
				for (const result of item.results) URL.revokeObjectURL(result.url);
			}
			return current.filter(
				(item) => item.status === "processing" || item.status === "queued",
			);
		});
	}, []);

	return { items, add, cancel, clear };
}
