import { HighlightPlugin } from "@platejs/basic-nodes/react"
import { serializeMd } from "@platejs/markdown"
import { createSlateEditor, KEYS } from "platejs"
import { describe, expect, it } from "vitest"
import { MarkdownKit } from "../markdown/markdown-kit"
import {
	applyHighlightToBlocks,
	getBlockLinkText,
	moveBlocks,
} from "./block-menu-actions"

const paragraph = (text: string) => ({
	type: KEYS.p,
	children: [{ text }],
})

const createEditor = (value: unknown[]) =>
	createSlateEditor({
		plugins: [...MarkdownKit, HighlightPlugin],
		value: value as never,
	})

const texts = (editor: ReturnType<typeof createEditor>) =>
	(editor.children as Array<{ children?: Array<{ text: string }> }>).map(
		(node) => node.children?.map((child) => child.text).join("") ?? "",
	)

describe("moveBlocks", () => {
	it("moves a block up and down", () => {
		const editor = createEditor([
			paragraph("a"),
			paragraph("b"),
			paragraph("c"),
		])

		expect(moveBlocks(editor as never, [[1]], "up")).toBe(true)
		expect(texts(editor)).toEqual(["b", "a", "c"])

		expect(moveBlocks(editor as never, [[0]], "up")).toBe(false)
		expect(moveBlocks(editor as never, [[2]], "down")).toBe(false)

		expect(moveBlocks(editor as never, [[1]], "down")).toBe(true)
		expect(texts(editor)).toEqual(["b", "c", "a"])
	})

	it("moves a contiguous group as a unit", () => {
		const editor = createEditor([
			paragraph("a"),
			paragraph("b"),
			paragraph("c"),
			paragraph("d"),
		])

		expect(moveBlocks(editor as never, [[1], [2]], "down")).toBe(true)
		expect(texts(editor)).toEqual(["a", "d", "b", "c"])
		expect(moveBlocks(editor as never, [[2], [3]], "up")).toBe(true)
		expect(texts(editor)).toEqual(["a", "b", "c", "d"])
	})

	it("refuses spans across different parents", () => {
		const editor = createEditor([paragraph("a"), paragraph("b")])
		expect(moveBlocks(editor as never, [[0], [1, 0]], "down")).toBe(false)
	})
})

describe("applyHighlightToBlocks", () => {
	it("highlights and unhighlights block text", () => {
		const editor = createEditor([paragraph("hello"), paragraph("world")])

		applyHighlightToBlocks(editor as never, [[0]], true)
		expect(editor.children[0]).toMatchObject({
			children: [{ text: "hello", highlight: true }],
		})
		expect(serializeMd(editor, { value: editor.children as never })).toContain(
			"<mark>hello</mark>",
		)

		applyHighlightToBlocks(editor as never, [[0]], false)
		expect(editor.children[0]).toMatchObject({
			children: [{ text: "hello" }],
		})
		expect(
			(editor.children[0] as { children: Array<Record<string, unknown>> })
				.children[0].highlight,
		).toBeUndefined()
	})
})

describe("getBlockLinkText", () => {
	it("links headings with an anchor and other blocks to the note", () => {
		const editor = createEditor([
			{ type: KEYS.h2, children: [{ text: "My Heading" }] },
			paragraph("body"),
		])

		expect(getBlockLinkText(editor as never, "notes/a", [[0]])).toBe(
			"[[notes/a#My Heading]]",
		)
		expect(getBlockLinkText(editor as never, "notes/a", [[1]])).toBe(
			"[[notes/a]]",
		)
	})
})
