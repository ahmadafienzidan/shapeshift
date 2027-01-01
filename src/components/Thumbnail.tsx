import { useEffect, useState } from "react";
import { isHeic, isImage } from "../lib/image";
import { VIDEO_KIND } from "../lib/mediaKind";

export function Thumbnail({ file }: { file: File }) {
	const [url, setUrl] = useState<string>();
	const isVideo = VIDEO_KIND.matches(file);
	const previewable = isVideo || (isImage(file) && !isHeic(file));

	useEffect(() => {
		if (!previewable) return;
		const objectUrl = URL.createObjectURL(file);
		setUrl(objectUrl);
		return () => URL.revokeObjectURL(objectUrl);
	}, [file, previewable]);

	return (
		<div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded bg-default">
			{url && isVideo ? (
				<video
					src={url}
					muted
					playsInline
					preload="metadata"
					className="size-full object-cover"
				/>
			) : url ? (
				<img src={url} alt="" className="size-full object-cover" />
			) : (
				<span className="font-mono text-[0.625rem] text-muted uppercase">
					{file.name.split(".").pop()}
				</span>
			)}
		</div>
	);
}
