// Kept apart from archive.ts so file pickers can recognize ZIPs without
// loading zip.js.
export const ZIP_KIND = {
	accept: ["application/zip", "application/x-zip-compressed", ".zip"],
	matches: (file: File) =>
		/^application\/(x-)?zip(-compressed)?$/.test(file.type) ||
		/\.zip$/i.test(file.name),
	formats: "ZIP",
};
