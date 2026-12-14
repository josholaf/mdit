import {
	FieldDescription,
	FieldLegend,
	FieldSet,
} from "@mdit/ui/components/field"
import { useCallback } from "react"
import { FeedbackForm } from "@/components/file-explorer/feedback/feedback-form"
import { useScreenCapture } from "@/contexts/screen-capture-context"

export function FeedbackTab() {
	const { onStartCapture } = useScreenCapture()
	const handleCancel = useCallback(() => undefined, [])

	return (
		<div className="flex-1 overflow-y-auto p-12">
			<FieldSet>
				<FieldLegend>Feedback</FieldLegend>
				<FieldDescription>
					Report a problem, suggest an improvement, or share your experience
					with Mdit.
				</FieldDescription>
				<div className="mt-6 max-w-xl">
					<FeedbackForm onCapture={onStartCapture} onCancel={handleCancel} />
				</div>
			</FieldSet>
		</div>
	)
}
