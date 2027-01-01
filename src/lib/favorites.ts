import { useSyncExternalStore } from "react";
import { TOOLS, type Tool } from "../tools";

const KEY = "favorites";

const listeners = new Set<() => void>();

// "storage" only fires in other tabs, so this tab notifies itself.
function subscribe(listener: () => void) {
	listeners.add(listener);
	window.addEventListener("storage", listener);
	return () => {
		listeners.delete(listener);
		window.removeEventListener("storage", listener);
	};
}

const savedIds = () => localStorage.getItem(KEY) ?? "[]";

export function useFavorites() {
	const ids: string[] = JSON.parse(useSyncExternalStore(subscribe, savedIds));
	const favorites = ids.flatMap(
		(id) => TOOLS.find((tool) => tool.id === id) ?? [],
	);

	const toggle = (tool: Tool) => {
		const next = favorites.includes(tool)
			? favorites.filter((favorite) => favorite !== tool)
			: [...favorites, tool];
		localStorage.setItem(KEY, JSON.stringify(next.map(({ id }) => id)));
		for (const listener of listeners) listener();
	};

	return { favorites, toggle };
}
