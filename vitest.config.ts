import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: {
			// The ESM build is over 2,000 files, slow enough on a cold disk to look
			// like a hang. The CJS build is a single file.
			"lucide-react": "lucide-react/dist/cjs/lucide-react.js",
		},
	},
	test: {
		include: ["src/**/*.test.{ts,tsx}"],
	},
});
