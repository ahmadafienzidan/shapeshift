// Kept apart from data.ts so other pages can recognize data files without
// loading its parsers.
export const JSON_KIND = {
	accept: [".json", "application/json"],
	matches: (file: File) => /\.json$/i.test(file.name),
	formats: "JSON",
};

export const DATA_KIND = {
	accept: [...JSON_KIND.accept, ".csv", ".tsv", ".yaml", ".yml"],
	matches: (file: File) => /\.(json|csv|tsv|ya?ml)$/i.test(file.name),
	formats: "JSON, CSV, YAML",
};
