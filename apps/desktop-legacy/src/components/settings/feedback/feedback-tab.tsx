import {
	FieldDescription,
	FieldLegend,
	FieldSet,
} from "@mdit/ui/components/field"
import { FeedbackButton } from "@/components/file-explorer/feedback"

export function FeedbackTab() {
	return (
		<div className="flex-1 overflow-y-auto p-12">
			<FieldSet>
				<FieldLegend>Feedback</FieldLegend>
				<FieldDescription>
					Report a problem, suggest an improvement, or share your experience
					with Mdit.
				</FieldDescription>
				<div className="mt-6">
					<FeedbackButton />
				</div>
			</FieldSet>
		</div>
	)
}
