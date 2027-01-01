import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { OpenFiles } from "../components/OpenFiles";
import { ToolPage } from "../components/ToolPage";
import { takeSharedFiles } from "../lib/incoming";
import { OPEN_TOOL } from "../tools";

// File Handling API (installed app on desktop Chromium), not in lib.dom yet.
declare global {
	interface Window {
		launchQueue?: {
			setConsumer(
				consumer: (params: { files: FileSystemFileHandle[] }) => void,
			): void;
		};
	}
}

export function OpenPage() {
	const [params] = useSearchParams();
	const shared = params.has("shared");
	const [files, setFiles] = useState<File[]>([]);

	useEffect(() => {
		if (shared) void takeSharedFiles().then(setFiles);
		window.launchQueue?.setConsumer(async ({ files: handles }) =>
			setFiles(await Promise.all(handles.map((handle) => handle.getFile()))),
		);
	}, [shared]);

	return (
		<ToolPage tool={OPEN_TOOL}>
			<OpenFiles files={files} onChange={setFiles} />
		</ToolPage>
	);
}
