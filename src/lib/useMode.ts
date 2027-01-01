import { useEffect, useEffectEvent, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { pageFromPath } from "../seo/routes";
import type { Tool } from "../tools";

// The address names the open tab of a tool, so search and other tools can link
// to one. An address without one, such as the sidebar's, leads back to the tab
// that was open last.
export function useMode<Id extends string>(tool: Tool, modes: { id: Id }[]) {
	const { pathname } = useLocation();
	const [params, setParams] = useSearchParams();
	const [first] = modes as [{ id: Id }];
	const [mode, setMode] = useState(first.id);

	// Tools stay mounted behind the open one, whose tabs may have the same names.
	const isOpen = pageFromPath(pathname) === tool.id;
	const linked = modes.find(({ id }) => id === params.get("mode"))?.id;
	if (isOpen && linked !== undefined && linked !== mode) setMode(linked);

	const openMode = (next: Id) => setParams({ mode: next }, { replace: true });

	const isUnnamed = isOpen && linked === undefined;
	const nameMode = useEffectEvent(() => openMode(mode));
	useEffect(() => {
		if (isUnnamed) nameMode();
	}, [isUnnamed]);

	return [mode, openMode] as const;
}
