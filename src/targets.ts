import type { LucideIcon } from "lucide-react";
import { DATA_KIND, JSON_KIND } from "./lib/dataKind";
import { isImage } from "./lib/image";
import { AUDIO_KIND, VIDEO_KIND } from "./lib/mediaKind";
import { PDF_KIND } from "./lib/pdfKind";
import { ZIP_KIND } from "./lib/zipKind";
import {
	BASE64_MODES,
	BASE64_TOOL,
	CHECKSUM_TOOL,
	COLOR_MODES,
	COLOR_TOOL,
	DATA_TOOL,
	JSON_TOOL,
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

const toolTarget = (tool: Tool): Target => ({
	id: tool.id,
	path: tool.path,
	icon: tool.icon,
	tile: tool.tile,
	nameId: `tool.${tool.id}.name`,
});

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
		toolTarget,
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

const ANY_TARGETS = [
	...ZIP_MODES.filter((mode) => mode.id === "create").map((mode) =>
		tabTarget(ZIP_TOOL, mode),
	),
	toolTarget(CHECKSUM_TOOL),
	...BASE64_MODES.filter((mode) => mode.id === "encode-file").map((mode) =>
		tabTarget(BASE64_TOOL, mode),
	),
];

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
	{
		titleId: "open.json",
		targets: [JSON_TOOL, DATA_TOOL].map(toolTarget),
		matches: JSON_KIND.matches,
	},
	{
		titleId: "open.data",
		targets: [toolTarget(DATA_TOOL)],
		matches: (file: File) =>
			DATA_KIND.matches(file) && !JSON_KIND.matches(file),
	},
];

export const targetsFor = (files: File[]) => [
	...TARGET_GROUPS.filter((group) => files.some(group.matches)),
	{ titleId: "open.any", targets: ANY_TARGETS },
];
