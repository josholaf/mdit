import { Button } from "@mdit/ui/components/button"
import { getFolderNameFromPath } from "@mdit/utils/path-utils"
import { Menu, MenuItem } from "@tauri-apps/api/menu"
import { ChevronDown, InboxIcon } from "lucide-react"
import { useHotkeysState, useDesktopRuntime, useWorkspaceState } from "@/state"

type WorkspaceDropdownProps = {
	workspacePath: string | null
	recentWorkspacePaths: string[]
	onWorkspaceSelect: (path: string) => void
	onWorkspaceRemove: (path: string) => void | Promise<void>
	onOpenFolderPicker: () => void
}

const VAULT_ICON_CHOICES = [
	"notebook-pen",
	"book-open",
	"brain",
	"layers",
	"archive",
	"house",
	"library",
	"folder-kanban",
	"sparkles",
	"inbox",
] as const

export function WorkspaceDropdown({
	workspacePath,
	recentWorkspacePaths,
	onWorkspaceSelect,
	onWorkspaceRemove,
	onOpenFolderPicker,
}: WorkspaceDropdownProps) {
	const openFolderHotkey = useHotkeysState((s) => s.hotkeys["open-folder"])
	const vaultIcon = useWorkspaceState((s) => s.vaultIcon)
	const { setVaultIcon } = useDesktopRuntime().workspace.commands
	const currentWorkspaceName = workspacePath
		? getFolderNameFromPath(workspacePath)
		: "No folder"

	const openNativeMenu = async () => {
		try {
			const items = []
			for (const path of recentWorkspacePaths.filter((item) => item !== workspacePath)) {
				items.push(await MenuItem.new({
					id: `workspace-${recentWorkspacePaths.indexOf(path)}`,
					text: getFolderNameFromPath(path),
					action: () => onWorkspaceSelect(path),
				}))
			}
			if (items.length > 0) {
				items.push(await MenuItem.new({ id: "workspace-separator", text: "────────" }))
			}
			items.push(await MenuItem.new({
				id: "open-folder",
				text: openFolderHotkey ? `Open Folder…  (${openFolderHotkey})` : "Open Folder…",
				action: onOpenFolderPicker,
			}))
			if (workspacePath) {
				items.push(await MenuItem.new({ id: "vault-separator", text: "────────" }))
				for (const name of VAULT_ICON_CHOICES) {
					items.push(await MenuItem.new({
						id: `vault-icon-${name}`,
						text: `${vaultIcon === name ? "✓ " : ""}Vault icon: ${name}`,
						action: () => { void setVaultIcon(vaultIcon === name ? null : name) },
					}))
				}
				for (const path of recentWorkspacePaths.filter((item) => item !== workspacePath)) {
					items.push(await MenuItem.new({
						id: `remove-workspace-${recentWorkspacePaths.indexOf(path)}`,
						text: `Remove ${getFolderNameFromPath(path)} from recent folders`,
						action: () => { void onWorkspaceRemove(path) },
					}))
				}
			}
			const menu = await Menu.new({ items })
			await menu.popup()
		} catch (error) {
			console.error("Failed to open native workspace menu:", error)
		}
	}

	return (
		<Button
			variant="ghost"
			size="sm"
			className="text-foreground/90 tracking-tight min-w-0 flex-1 px-1.5! h-8 hover:bg-background/40"
			onClick={() => void openNativeMenu()}
			aria-label="Choose workspace folder"
			title="Choose workspace folder"
		>
			<InboxIcon className="size-4 shrink-0 text-muted-foreground" />
			<span className="flex-1 text-start text-sm text-overflow-mask">
				{currentWorkspaceName}
			</span>
			<ChevronDown className="ml-auto size-4 shrink-0" />
		</Button>
	)
}
