import type { PlateLeafProps } from "platejs/react"
import { PlateLeaf } from "platejs/react"

export function HighlightLeaf(props: PlateLeafProps) {
	return (
		<PlateLeaf
			{...props}
			as="mark"
			className="bg-yellow-200/70 text-inherit dark:bg-yellow-400/40"
		>
			{props.children}
		</PlateLeaf>
	)
}
