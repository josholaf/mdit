import { describe, expect, it } from "vitest"
import { getSlashItemScore } from "./slash-input"

const todoItem = {
	value: "listTodo",
	label: "To-do list",
	keywords: ["checklist", "task", "todo", "checkbox"],
	group: "Basic blocks",
}
const tableItem = {
	value: "table",
	label: "Table",
	keywords: [],
	group: "Basic blocks",
}
const textItem = {
	value: "p",
	label: "Text",
	keywords: ["paragraph"],
	group: "Basic blocks",
}

describe("getSlashItemScore", () => {
	it("ranks an exact keyword match first for /task", () => {
		expect(getSlashItemScore(todoItem, "task")).toBe(0)
		expect(getSlashItemScore(todoItem, "task")).toBeLessThan(
			getSlashItemScore(tableItem, "task"),
		)
		expect(getSlashItemScore(todoItem, "task")).toBeLessThan(
			getSlashItemScore(textItem, "task"),
		)
	})

	it("matches the todo alias", () => {
		expect(getSlashItemScore(todoItem, "todo")).toBe(0)
	})

	it("keeps original order when search is empty", () => {
		expect(getSlashItemScore(todoItem, "")).toBe(0)
		expect(getSlashItemScore(tableItem, "")).toBe(0)
	})

	it("ranks label prefix above keyword-only prefix", () => {
		const labelPrefixed = getSlashItemScore(tableItem, "tab")
		const keywordOnly = getSlashItemScore(
			{ value: "x", label: "Other", keywords: ["table"], group: "G" },
			"tab",
		)
		expect(labelPrefixed).toBeLessThan(keywordOnly)
	})
})
