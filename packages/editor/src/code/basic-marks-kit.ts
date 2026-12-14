import {
	BoldPlugin,
	CodePlugin,
	HighlightPlugin,
	ItalicPlugin,
	KbdPlugin,
	StrikethroughPlugin,
	SubscriptPlugin,
	SuperscriptPlugin,
	UnderlinePlugin,
} from "@platejs/basic-nodes/react"
import { CodeLeaf } from "../code/node-code"
import { HighlightLeaf } from "../code/node-highlight"
import { KbdLeaf } from "../code/node-kbd"

export const BasicMarksKit = [
	BoldPlugin,
	ItalicPlugin,
	UnderlinePlugin,
	CodePlugin.configure({
		node: { component: CodeLeaf },
		shortcuts: { toggle: { keys: "mod+e" } },
	}),
	StrikethroughPlugin.configure({
		shortcuts: { toggle: { keys: "mod+shift+x" } },
	}),
	SubscriptPlugin.configure({
		shortcuts: { toggle: { keys: "mod+comma" } },
	}),
	SuperscriptPlugin.configure({
		shortcuts: { toggle: { keys: "mod+period" } },
	}),
	KbdPlugin.withComponent(KbdLeaf),
	HighlightPlugin.withComponent(HighlightLeaf),
]
