import type { Processor } from "../lib/useBatch";
import { useBatch } from "../lib/useBatch";
import { Dropzone, type FileKind } from "./Dropzone";
import { FileQueue } from "./FileQueue";

export function BatchTool({
	kind,
	process,
	zipName,
	sizesComparable,
}: {
	kind: FileKind;
	process: Processor;
	zipName: string;
	sizesComparable?: boolean;
}) {
	const { items, add, cancel, clear } = useBatch();

	return (
		<>
			<Dropzone kind={kind} onFiles={(files) => add(files, process)} />
			<FileQueue
				items={items}
				onCancel={cancel}
				onClear={clear}
				zipName={zipName}
				sizesComparable={sizesComparable}
			/>
		</>
	);
}
