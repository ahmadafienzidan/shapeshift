import {
	AudioLines,
	Binary,
	Braces,
	CircleDot,
	Clapperboard,
	Combine,
	Crop,
	Droplet,
	FileCode,
	FileImage,
	FileJson,
	Files,
	FileText,
	Fingerprint,
	FolderArchive,
	FolderOpen,
	GitCompare,
	ImagePlay,
	Images,
	KeyRound,
	LayoutGrid,
	LockKeyhole,
	type LucideIcon,
	Mic,
	Minimize2,
	MonitorUp,
	NotebookPen,
	PackageOpen,
	PackagePlus,
	Palette,
	Proportions,
	QrCode,
	RefreshCcw,
	ScanEye,
	ScanText,
	Scissors,
	Signature,
	Sparkle,
	Stamp,
	Type,
	Webcam,
	Wrench,
} from "lucide-react";
import type { MetaPage } from "./seo/text";

export type ToolGroup =
	| "images"
	| "media"
	| "documents"
	| "files"
	| "data"
	| "developer";

export type Tool = {
	id: Exclude<MetaPage, "home">;
	path: string;
	icon: LucideIcon;
	tile: string;
	group: ToolGroup;
};

export const CONVERT_TOOL: Tool = {
	id: "convert",
	path: "/convert",
	icon: RefreshCcw,
	tile: "bg-electric text-ink",
	group: "images",
};

export const COMPRESS_TOOL: Tool = {
	id: "compress",
	path: "/compress",
	icon: Minimize2,
	tile: "bg-iris text-white",
	group: "images",
};

export const RESIZE_TOOL: Tool = {
	id: "resize",
	path: "/resize",
	icon: Proportions,
	tile: "bg-coral text-ink",
	group: "images",
};

export const OCR_TOOL: Tool = {
	id: "ocr",
	path: "/ocr",
	icon: ScanText,
	tile: "bg-electric text-ink",
	group: "images",
};

export const ICONS_TOOL: Tool = {
	id: "icons",
	path: "/icons",
	icon: Sparkle,
	tile: "bg-electric text-ink",
	group: "images",
};

export const METADATA_TOOL: Tool = {
	id: "metadata",
	path: "/metadata",
	icon: ScanEye,
	tile: "bg-sun text-ink",
	group: "images",
};

export const VIDEO_TOOL: Tool = {
	id: "video",
	path: "/video",
	icon: Clapperboard,
	tile: "bg-iris text-white",
	group: "media",
};

export type VideoMode = "compress" | "trim" | "audio" | "gif";

export const VIDEO_MODES = [
	{ id: "compress", icon: Minimize2, labelId: "video.mode.compress" },
	{ id: "trim", icon: Scissors, labelId: "video.mode.trim" },
	{ id: "audio", icon: AudioLines, labelId: "video.mode.audio" },
	{ id: "gif", icon: ImagePlay, labelId: "video.mode.gif" },
] satisfies { id: VideoMode; icon: LucideIcon; labelId: string }[];

export const videoModePath = (mode: VideoMode) =>
	`${VIDEO_TOOL.path}?mode=${mode}`;

export const RECORD_TOOL: Tool = {
	id: "record",
	path: "/record",
	icon: CircleDot,
	tile: "bg-coral text-ink",
	group: "media",
};

export type RecordMode = "screen" | "camera" | "sound";

export const RECORD_MODES = [
	{ id: "screen", icon: MonitorUp, labelId: "record.mode.screen" },
	{ id: "camera", icon: Webcam, labelId: "record.mode.camera" },
	{ id: "sound", icon: Mic, labelId: "record.mode.sound" },
] satisfies { id: RecordMode; icon: LucideIcon; labelId: string }[];

export const recordModePath = (mode: RecordMode) =>
	`${RECORD_TOOL.path}?mode=${mode}`;

export const PDF_TOOL: Tool = {
	id: "pdf",
	path: "/pdf",
	icon: FileText,
	tile: "bg-coral text-ink",
	group: "documents",
};

export type PdfMode =
	| "images-to-pdf"
	| "pdf-to-images"
	| "pdf-to-md"
	| "merge"
	| "compress"
	| "organize"
	| "stamp"
	| "sign"
	| "protect";

export const PDF_MODES = [
	{ id: "images-to-pdf", icon: Images, labelId: "pdf.mode.images-to-pdf" },
	{ id: "pdf-to-images", icon: FileImage, labelId: "pdf.mode.pdf-to-images" },
	{ id: "pdf-to-md", icon: FileCode, labelId: "pdf.mode.pdf-to-md" },
	{ id: "merge", icon: Files, labelId: "pdf.mode.merge" },
	{ id: "compress", icon: Minimize2, labelId: "pdf.mode.compress" },
	{ id: "organize", icon: LayoutGrid, labelId: "pdf.mode.organize" },
	{ id: "stamp", icon: Stamp, labelId: "pdf.mode.stamp" },
	{ id: "sign", icon: Signature, labelId: "pdf.mode.sign" },
	{ id: "protect", icon: LockKeyhole, labelId: "pdf.mode.protect" },
] satisfies { id: PdfMode; icon: LucideIcon; labelId: string }[];

export const pdfModePath = (mode: PdfMode) => `${PDF_TOOL.path}?mode=${mode}`;

export const MARKDOWN_TOOL: Tool = {
	id: "markdown",
	path: "/markdown",
	icon: NotebookPen,
	tile: "bg-sun text-ink",
	group: "documents",
};

export const QR_TOOL: Tool = {
	id: "qr",
	path: "/qr",
	icon: QrCode,
	tile: "bg-iris text-white",
	group: "documents",
};

export const ZIP_TOOL: Tool = {
	id: "zip",
	path: "/zip",
	icon: FolderArchive,
	tile: "bg-sun text-ink",
	group: "files",
};

export type ZipMode = "create" | "open";

export const ZIP_MODES = [
	{ id: "create", icon: PackagePlus, labelId: "zip.mode.create" },
	{ id: "open", icon: PackageOpen, labelId: "zip.mode.open" },
] satisfies { id: ZipMode; icon: LucideIcon; labelId: string }[];

export const zipModePath = (mode: ZipMode) => `${ZIP_TOOL.path}?mode=${mode}`;

export const DATA_TOOL: Tool = {
	id: "data",
	path: "/data",
	icon: Braces,
	tile: "bg-sun text-ink",
	group: "data",
};

export const BASE64_TOOL: Tool = {
	id: "base64",
	path: "/base64",
	icon: Binary,
	tile: "bg-coral text-ink",
	group: "data",
};

export const CHECKSUM_TOOL: Tool = {
	id: "checksum",
	path: "/checksum",
	icon: Fingerprint,
	tile: "bg-electric text-ink",
	group: "files",
};

export const PASSWORD_TOOL: Tool = {
	id: "password",
	path: "/password",
	icon: KeyRound,
	tile: "bg-iris text-white",
	group: "files",
};

export const MERGE_TOOL: Tool = {
	id: "merge",
	path: "/merge",
	icon: Combine,
	tile: "bg-sun text-ink",
	group: "images",
};

export const WATERMARK_TOOL: Tool = {
	id: "watermark",
	path: "/watermark",
	icon: Droplet,
	tile: "bg-iris text-white",
	group: "images",
};

export const CROP_TOOL: Tool = {
	id: "crop",
	path: "/crop",
	icon: Crop,
	tile: "bg-iris text-white",
	group: "images",
};

export const TEXT_TOOL: Tool = {
	id: "text",
	path: "/text",
	icon: Type,
	tile: "bg-coral text-ink",
	group: "data",
};

export const COLOR_TOOL: Tool = {
	id: "color",
	path: "/color",
	icon: Palette,
	tile: "bg-coral text-ink",
	group: "images",
};

export const JSON_TOOL: Tool = {
	id: "json",
	path: "/json",
	icon: FileJson,
	tile: "bg-sun text-ink",
	group: "developer",
};

export const DIFF_TOOL: Tool = {
	id: "diff",
	path: "/diff",
	icon: GitCompare,
	tile: "bg-iris text-white",
	group: "developer",
};

export const DEVTOOLS_TOOL: Tool = {
	id: "devtools",
	path: "/devtools",
	icon: Wrench,
	tile: "bg-electric text-ink",
	group: "developer",
};

// Not listed with the tools: it is where files shared with or opened in the
// installed app land, before a tool is picked for them.
export const OPEN_TOOL: Tool = {
	id: "open",
	path: "/open",
	icon: FolderOpen,
	tile: "bg-electric text-ink",
	group: "images",
};

export const TOOLS: Tool[] = [
	CONVERT_TOOL,
	COMPRESS_TOOL,
	RESIZE_TOOL,
	CROP_TOOL,
	MERGE_TOOL,
	WATERMARK_TOOL,
	OCR_TOOL,
	ICONS_TOOL,
	METADATA_TOOL,
	COLOR_TOOL,
	VIDEO_TOOL,
	RECORD_TOOL,
	PDF_TOOL,
	MARKDOWN_TOOL,
	QR_TOOL,
	ZIP_TOOL,
	PASSWORD_TOOL,
	CHECKSUM_TOOL,
	DATA_TOOL,
	TEXT_TOOL,
	BASE64_TOOL,
	JSON_TOOL,
	DIFF_TOOL,
	DEVTOOLS_TOOL,
];

export const TOOL_GROUPS: ToolGroup[] = [
	"images",
	"media",
	"documents",
	"files",
	"data",
	"developer",
];
