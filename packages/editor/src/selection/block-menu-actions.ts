import { KEYS, type Path, PathApi } from "platejs"

type SlateNode = { children?: unknown[]; [key: string]: unknown }

type BlockMenuEditor = {
	children: unknown[]
	selection: unknown
	api: {
		node: (path: Path) => [unknown, Path] | undefined
		start: (path: Path) => unknown
		end: (path: Path) => unknown
		string: (path: Path) => string
	}
	tf: {
		insertNodes: (nodes: unknown, options: { at: Path }) => void
		removeNodes: (options: { at: Path }) => void
		select: (target: unknown) => void
		addMark: (key: string, value: unknown) => void
		removeMark: (key: string) => void
	}
}

const HEADING_TYPES: ReadonlySet<string> = new Set([
	KEYS.h1,
	KEYS.h2,
	KEYS.h3,
	KEYS.h4,
	KEYS.h5,
	KEYS.h6,
])

function sortedUniquePaths(paths: Path[]): Path[] {
	const seen = new Set<string>()
	const unique: Path[] = []
	for (const path of paths) {
		const key = JSON.stringify(path)
		if (seen.has(key)) continue
		seen.add(key)
		unique.push(path)
	}
	return unique.sort(PathApi.compare)
}

function getSiblingCount(editor: BlockMenuEditor, parentPath: Path): number {
	if (parentPath.length === 0) {
		return editor.children.length
	}
	const entry = editor.api.node(parentPath)
	const node = entry?.[0] as SlateNode | undefined
	return node?.children?.length ?? 0
}

export function canMoveBlocks(
	editor: BlockMenuEditor,
	paths: Path[],
	direction: "up" | "down",
): boolean {
	const sorted = sortedUniquePaths(paths)
	if (sorted.length === 0) return false
	const parentPath = sorted[0].slice(0, -1)
	if (
		sorted.some(
			(path) => PathApi.equals(path.slice(0, -1), parentPath) === false,
		)
	) {
		return false
	}
	const first = sorted[0][sorted[0].length - 1]
	const last = sorted[sorted.length - 1][sorted[0].length - 1]
	if (direction === "up") return first > 0
	return last < getSiblingCount(editor, parentPath) - 1
}

/**
 * Moves the given sibling blocks one step up or down by removing and
 * reinserting them. Returns false when the move is not possible (selection
 * spans different parents, or the group is already at the edge).
 */
export function moveBlocks(
	editor: BlockMenuEditor,
	paths: Path[],
	direction: "up" | "down",
): boolean {
	const sorted = sortedUniquePaths(paths)
	if (sorted.length === 0) return false

	const parentPath = sorted[0].slice(0, -1)
	if (
		sorted.some(
			(path) => PathApi.equals(path.slice(0, -1), parentPath) === false,
		)
	) {
		return false
	}

	const indices = sorted.map((path) => path[path.length - 1])
	const first = indices[0]
	const last = indices[indices.length - 1]
	const siblingCount = getSiblingCount(editor, parentPath)

	let targetIndex: number
	if (direction === "up") {
		if (first === 0) return false
		targetIndex = first - 1
	} else {
		if (last >= siblingCount - 1) return false
		targetIndex = last - sorted.length + 2
	}

	const nodes = sorted.map((path) => editor.api.node(path)?.[0])
	if (nodes.some((node) => node === undefined)) return false

	for (const path of [...sorted].reverse()) {
		editor.tf.removeNodes({ at: path })
	}
	editor.tf.insertNodes(nodes, { at: [...parentPath, targetIndex] })
	return true
}

/**
 * Applies or removes the highlight mark on every leaf inside the given
 * blocks. Plate's mark transforms act on the current selection, so each
 * block range is selected in turn and the original selection restored.
 */
export function applyHighlightToBlocks(
	editor: BlockMenuEditor,
	paths: Path[],
	highlighted: boolean,
): void {
	const previousSelection = editor.selection
	for (const path of sortedUniquePaths(paths)) {
		const start = editor.api.start(path)
		const end = editor.api.end(path)
		if (!start || !end) continue
		editor.tf.select({ anchor: start, focus: end })
		if (highlighted) {
			editor.tf.addMark(KEYS.highlight, true)
		} else {
			editor.tf.removeMark(KEYS.highlight)
		}
	}
	if (previousSelection) {
		editor.tf.select(previousSelection)
	}
}

/**
 * Builds the copyable link for the first selected block: a wiki link to the
 * note, with a heading anchor appended for heading blocks.
 */
export function getBlockLinkText(
	editor: BlockMenuEditor,
	wikiTarget: string,
	paths: Path[],
): string {
	const [firstPath] = sortedUniquePaths(paths)
	if (!firstPath) return `[[${wikiTarget}]]`

	const node = editor.api.node(firstPath)?.[0] as SlateNode | undefined
	const headingText = HEADING_TYPES.has(node?.type as string)
		? editor.api.string(firstPath).trim()
		: ""
	return headingText ? `[[${wikiTarget}#${headingText}]]` : `[[${wikiTarget}]]`
}
