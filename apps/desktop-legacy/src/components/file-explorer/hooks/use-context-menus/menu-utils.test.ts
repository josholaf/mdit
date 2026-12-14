import { describe, expect, it } from "vitest"
import type { WorkspaceEntry } from "@/state/workspace"
import {
	collectMoveDestinations,
	formatLastEdited,
	getEntryCopyLinkText,
} from "./menu-utils"

const entry = (
	path: string,
	isDirectory: boolean,
	children?: WorkspaceEntry[],
): WorkspaceEntry => ({
	path,
	name: path.split("/").pop() ?? path,
	isDirectory,
	children,
})

const workspace = "/vault"
const entries: WorkspaceEntry[] = [
	entry("/vault/notes", true, [
		entry("/vault/notes/archive", true, []),
		entry("/vault/notes/a.md", false),
	]),
	entry("/vault/top.md", false),
]

describe("collectMoveDestinations", () => {
	it("lists nested folders by relative path", () => {
		const destinations = collectMoveDestinations(entries, workspace, [
			"/vault/top.md",
		])
		expect(destinations.map((d) => d.label)).toEqual(["notes", "notes/archive"])
	})

	it("includes the workspace root when moving from a nested folder", () => {
		const destinations = collectMoveDestinations(entries, workspace, [
			"/vault/notes/a.md",
		])
		expect(destinations[0].label).toBe("vault")
	})

	it("excludes the current parent", () => {
		const destinations = collectMoveDestinations(entries, workspace, [
			"/vault/notes/a.md",
		])
		expect(destinations.map((d) => d.path)).not.toContain("/vault/notes")
		expect(destinations.map((d) => d.label)).toEqual(["vault", "notes/archive"])
	})

	it("excludes moving a folder into itself, its descendants, and its parent", () => {
		const destinations = collectMoveDestinations(entries, workspace, [
			"/vault/notes",
		])
		expect(destinations).toEqual([])
	})
})

describe("getEntryCopyLinkText", () => {
	it("copies a wiki link for notes", () => {
		expect(
			getEntryCopyLinkText(entry("/vault/notes/a.md", false), workspace),
		).toBe("[[notes/a]]")
	})

	it("copies the absolute path for folders and other files", () => {
		expect(getEntryCopyLinkText(entry("/vault/notes", true), workspace)).toBe(
			"/vault/notes",
		)
		expect(
			getEntryCopyLinkText(entry("/vault/pic.png", false), workspace),
		).toBe("/vault/pic.png")
	})
})

describe("formatLastEdited", () => {
	it("formats a date and rejects missing dates", () => {
		expect(
			formatLastEdited(new Date(2026, 11, 14, 19, 55))?.startsWith(
				"Last edited Dec 14",
			),
		).toBe(true)
		expect(formatLastEdited(undefined)).toBeNull()
		expect(formatLastEdited(new Date(Number.NaN))).toBeNull()
	})
})
