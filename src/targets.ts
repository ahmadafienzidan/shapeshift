import type { LucideIcon } from "lucide-react";
import { isImage } from "./lib/image";
import { AUDIO_KIND, VIDEO_KIND } from "./lib/mediaKind";
import { PDF_KIND } from "./lib/pdfKind";
import { ZIP_KIND } from "./lib/zipKind";
import {
	PDF_MODES,
	PDF_TOOL,
	pdfModePath,
	QR_TOOL,
	TOOLS,
	VIDEO_MODES,
	VIDEO_TOOL,
	videoModePath,
	ZIP_MODES,
	ZIP_TOOL,
	zipModePath,
} from "./tools";

// A tool (or PDF mode) that files can be handed to.
export type Target = {
	id: string;
	path: string;
	icon: LucideIcon;
	tile: string;
	nameId: string;
	contextId?: string;
};

const pdfTarget = (mode: (typeof PDF_MODES)[number]): Target => ({
	id: `pdf-${mode.id}`,
	path: pdfModePath(mode.id),
	icon: mode.icon,
	tile: PDF_TOOL.tile,
	nameId: mode.labelId,
	contextId: "tool.pdf.name",
});

export const IMAGE_TARGETS: Target[] = [
	...[...TOOLS.filter((tool) => tool.group === "images"), QR_TOOL].map(
		(tool) => ({
			id: tool.id,
			path: tool.path,
			icon: tool.icon,
			tile: tool.tile,
			nameId: `tool.${tool.id}.name`,
		}),
	),
	...PDF_MODES.filter((mode) => mode.id === "images-to-pdf").map(pdfTarget),
];

const videoTarget = (
	kind: "video" | "audio",
	mode: (typeof VIDEO_MODES)[number],
): Target => ({
	id: `${kind}-${mode.id}`,
	path: videoModePath(mode.id),
	icon: mode.icon,
	tile: VIDEO_TOOL.tile,
	nameId: mode.labelId,
	contextId: "tool.video.name",
});

export const VIDEO_TARGETS = VIDEO_MODES.map((mode) =>
	videoTarget("video", mode),
);

export const AUDIO_TARGETS = VIDEO_MODES.filter(
	(mode) => mode.id === "audio" || mode.id === "trim",
).map((mode) => videoTarget("audio", mode));

export const PDF_TARGETS = PDF_MODES.filter(
	(mode) => mode.id !== "images-to-pdf",
).map(pdfTarget);

export const ZIP_TARGETS: Target[] = ZIP_MODES.filter(
	(mode) => mode.id === "open",
).map((mode) => ({
	id: `zip-${mode.id}`,
	path: zipModePath(mode.id),
	icon: mode.icon,
	tile: ZIP_TOOL.tile,
	nameId: mode.labelId,
	contextId: "tool.zip.name",
}));

export const TARGET_GROUPS = [
	{ titleId: "open.images", targets: IMAGE_TARGETS, matches: isImage },
	{
		titleId: "open.videos",
		targets: VIDEO_TARGETS,
		matches: VIDEO_KIND.matches,
	},
	{
		titleId: "open.audio",
		targets: AUDIO_TARGETS,
		matches: AUDIO_KIND.matches,
	},
	{ titleId: "open.pdfs", targets: PDF_TARGETS, matches: PDF_KIND.matches },
	{ titleId: "open.zips", targets: ZIP_TARGETS, matches: ZIP_KIND.matches },
];
