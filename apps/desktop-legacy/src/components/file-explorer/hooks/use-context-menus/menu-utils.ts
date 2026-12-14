import {
	getFolderNameFromPath,
	isPathEqualOrDescendant,
	normalizePathSeparators,
} from "@mdit/utils/path-utils"
import { dirname, relative } from "pathe"
import type { WorkspaceEntry } from "@/state/workspace"
import { toWikiTargetFromAbsolutePath } from "@/utils/wiki-link-utils"

export type MoveDestination = {
	path: string
	label: string
}

const MAX_MOVE_DESTINATIONS = 100

function collectDirectories(
	entries: WorkspaceEntry[],
	workspacePath: string,
	destinations: MoveDestination[],
) {
	for (const entry of entries) {
		if (!entry.isDirectory) continue
		const path = normalizePathSeparators(entry.path)
		const label =
			normalizePathSeparators(relative(workspacePath, path)) || entry.name
		destinations.push({ path, label })
		collectDirectories(entry.children ?? [], workspacePath, destinations)
	}
}

/**
 * Lists every folder a move can target: the workspace root first, then all
 * nested folders by workspace-relative path. Destinations that are the
 * current parent of every source, or inside a moved folder, are excluded.
 */
export function collectMoveDestinations(
	entries: WorkspaceEntry[],
	workspacePath: string,
	sourcePaths: string[],
): MoveDestination[] {
	const normalizedWorkspace = normalizePathSeparators(workspacePath)
	const sources = sourcePaths.map((path) => normalizePathSeparators(path))
	const candidates: MoveDestination[] = [
		{
			path: normalizedWorkspace,
			label: getFolderNameFromPath(normalizedWorkspace),
		},
	]
	collectDirectories(entries, normalizedWorkspace, candidates)

	return candidates
		.filter((candidate) => {
			return !sources.every((source) => {
				const isSelfOrDescendant = isPathEqualOrDescendant(
					candidate.path,
					source,
				)
				const isCurrentParent =
					candidate.path === normalizePathSeparators(dirname(source))
				return isSelfOrDescendant || isCurrentParent
			})
		})
		.slice(0, MAX_MOVE_DESTINATIONS)
}

/**
 * The text copied by "Copy link": a wiki link for notes (mdit's native link
 * format), the absolute path for everything else.
 */
export function getEntryCopyLinkText(
	entry: WorkspaceEntry,
	workspacePath: string | null,
): string {
	if (
		workspacePath &&
		!entry.isDirectory &&
		entry.name.toLowerCase().endsWith(".md")
	) {
		return `[[${toWikiTargetFromAbsolutePath(workspacePath, entry.path)}]]`
	}
	return entry.path
}

export function formatLastEdited(date: Date | undefined | null): string | null {
	if (!date || Number.isNaN(date.getTime())) return null
	return `Last edited ${date.toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	})}`
}
