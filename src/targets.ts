import type { LucideIcon } from "lucide-react";
import { isImage } from "./lib/image";
import { AUDIO_KIND, VIDEO_KIND } from "./lib/mediaKind";
import { PDF_KIND } from "./lib/pdfKind";
import { ZIP_KIND } from "./lib/zipKind";
import {
	COLOR_MODES,
	COLOR_TOOL,
	modePath,
	PDF_MODES,
	PDF_TOOL,
	QR_MODES,
	QR_TOOL,
	TOOLS,
	type Tool,
	type ToolMode,
	VIDEO_MODES,
	VIDEO_TOOL,
	ZIP_MODES,
	ZIP_TOOL,
} from "./tools";

// A tool, or one of its tabs, that files can be handed to.
export type Target = {
	id: string;
	path: string;
	icon: LucideIcon;
	tile: string;
	nameId: string;
	contextId?: string;
};

const tabTarget = (tool: Tool, mode: ToolMode): Target => ({
	id: `${tool.id}-${mode.id}`,
	path: modePath(tool, mode.id),
	icon: mode.icon,
	tile: tool.tile,
	nameId: mode.labelId,
	contextId: `tool.${tool.id}.name`,
});

export const IMAGE_TARGETS: Target[] = [
	...TOOLS.filter((tool) => tool.group === "images" && !tool.modes).map(
		(tool) => ({
			id: tool.id,
			path: tool.path,
			icon: tool.icon,
			tile: tool.tile,
			nameId: `tool.${tool.id}.name`,
		}),
	),
	...COLOR_MODES.filter((mode) => mode.id === "palette").map((mode) =>
		tabTarget(COLOR_TOOL, mode),
	),
	...QR_MODES.filter((mode) => mode.id === "scan").map((mode) =>
		tabTarget(QR_TOOL, mode),
	),
	...PDF_MODES.filter((mode) => mode.id === "images-to-pdf").map((mode) =>
		tabTarget(PDF_TOOL, mode),
	),
];

export const VIDEO_TARGETS = VIDEO_MODES.map((mode) =>
	tabTarget(VIDEO_TOOL, mode),
);

// Listed below those for videos when there are files of both kinds, so their
// ids differ.
export const AUDIO_TARGETS = VIDEO_MODES.filter(
	(mode) => mode.id === "audio" || mode.id === "trim",
).map((mode) => ({
	...tabTarget(VIDEO_TOOL, mode),
	id: `audio-${mode.id}`,
}));

export const PDF_TARGETS = PDF_MODES.filter(
	(mode) => mode.id !== "images-to-pdf",
).map((mode) => tabTarget(PDF_TOOL, mode));

export const ZIP_TARGETS = ZIP_MODES.filter((mode) => mode.id === "open").map(
	(mode) => tabTarget(ZIP_TOOL, mode),
);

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
