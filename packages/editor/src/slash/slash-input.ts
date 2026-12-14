import { KEYS, type TComboboxInputElement } from "platejs"

export type SlashInputSource = "slash-trigger" | "insert-handle"

export type SlashInputElement = TComboboxInputElement & {
	source?: SlashInputSource
}

export type SlashInputCancelCause =
	| "arrowLeft"
	| "arrowRight"
	| "backspace"
	| "blur"
	| "deselect"
	| "escape"
	| "manual"

export type SlashInputCancelBehavior = {
	move?: "left" | "right"
	restoreText: string | null
}

export type SlashRankableItem = {
	value: string
	label?: string
	keywords?: string[]
	group?: string
}

/**
 * Ranks a slash item for a search string. Lower is better: exact keyword
 * matches first, then label prefix matches, so typing e.g. "task" surfaces
 * the to-do list item (keyword "task") at the top instead of leaving it
 * buried in group order.
 */
export function getSlashItemScore(
	item: SlashRankableItem,
	search: string,
): number {
	const query = search.trim().toLowerCase()
	if (!query) return 0

	const label = item.label?.toLowerCase() ?? ""
	const keywords = (item.keywords ?? []).map((keyword) => keyword.toLowerCase())
	const value = item.value.toLowerCase()
	const group = item.group?.toLowerCase() ?? ""

	if (keywords.includes(query) || label === query) return 0
	if (label.startsWith(query)) return 1
	if (keywords.some((keyword) => keyword.startsWith(query))) return 2
	if (label.includes(query)) return 3
	if (keywords.some((keyword) => keyword.includes(query))) return 4
	if (value.startsWith(query)) return 5
	if (value.includes(query)) return 6
	if (group.startsWith(query) || group.includes(query)) return 7
	return 8
}

export const createSlashInputNode = ({
	source = "slash-trigger",
	type = KEYS.slashInput,
}: {
	source?: SlashInputSource
	type?: string
} = {}): SlashInputElement => ({
	type,
	value: "",
	children: [{ text: "" }],
	source,
})

export const getSlashInputCancelBehavior = ({
	cause,
	source,
	trigger,
	value,
}: {
	cause: SlashInputCancelCause
	source?: SlashInputSource
	trigger: string
	value: string
}): SlashInputCancelBehavior => {
	const move =
		cause === "arrowLeft"
			? "left"
			: cause === "arrowRight"
				? "right"
				: undefined

	if (source === "insert-handle") {
		return {
			move,
			restoreText: cause === "backspace" ? null : value,
		}
	}

	return {
		move,
		restoreText: cause === "backspace" ? null : `${trigger}${value}`,
	}
}
