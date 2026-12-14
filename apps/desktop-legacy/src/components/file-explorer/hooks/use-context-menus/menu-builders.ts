import { normalizePathSeparators } from "@mdit/utils/path-utils"
import {
	Menu,
	MenuItem,
	PredefinedMenuItem,
	Submenu,
} from "@tauri-apps/api/menu"
import { readTextFile, stat } from "@tauri-apps/plugin-fs"
import { toast } from "sonner"
import clipboard from "tauri-plugin-clipboard-api"
import { collectAIRenameTargets } from "@/components/common/explorer-agent/ai-rename-targets"
import {
	getRevealInFileManagerLabel,
	revealInFileManager,
} from "@/components/file-explorer/utils/file-manager"
import {
	getTemplateFiles,
	saveNoteAsTemplate,
} from "@/components/file-explorer/utils/template-utils"
import type { WorkspaceEntry } from "@/state/workspace"
import { isImageFile } from "@/utils/file-icon"
import {
	collectMoveDestinations,
	formatLastEdited,
	getEntryCopyLinkText,
} from "./menu-utils"

const REVEAL_LABEL = getRevealInFileManagerLabel()
const REVEAL_ACCELERATOR = "CmdOrCtrl+Alt+R"
const DELETE_ACCELERATOR =
	typeof navigator !== "undefined" && navigator.userAgent.includes("Mac")
		? "Backspace"
		: "Delete"

type MoveEntryFn = (
	sourcePath: string,
	destinationDirectoryPath: string,
	options?: { onConflict?: "fail" | "auto-rename" },
) => Promise<boolean>

type BaseMenuOptions = {
	beginRenaming: (entry: WorkspaceEntry) => void
	handleDeleteEntries: (paths: string[]) => Promise<void>
	hasLockedPathConflict: (paths: string[]) => boolean
	openIconPicker: (path: string) => void
	workspacePath: string | null
	entries: WorkspaceEntry[]
	moveEntry: MoveEntryFn
	duplicateEntry: (sourcePath: string) => Promise<string | null>
	pinnedDirectories: string[]
	favoriteEntry: (path: string) => Promise<void>
	unfavoriteEntry: (path: string) => Promise<void>
}

type EntryMenuOptions = BaseMenuOptions & {
	entry: WorkspaceEntry
	selectionPaths: string[]
	openTabInNewTab: (path: string) => Promise<void>
	canRenameNoteWithAI: boolean
	renameNotesWithAI: (entries: WorkspaceEntry[]) => Promise<void>
	canMoveNotesWithAI: boolean
	moveNotesWithAI: (entries: WorkspaceEntry[]) => Promise<void>
	lookupEntryByPath: (path: string) => WorkspaceEntry | undefined
	openImageEdit: (path: string) => void
}

type DirectoryMenuOptions = BaseMenuOptions & {
	directoryEntry: WorkspaceEntry
	selectionPaths: string[]
	beginNewFolder: (directoryPath: string) => void
	createNote: (
		directoryPath: string,
		options?: {
			initialName?: string
			initialContent?: string
			openTab?: boolean
		},
	) => Promise<string>
	copyEntry: (
		sourcePath: string,
		destinationDirectoryPath: string,
	) => Promise<string | null>
}

const separator = () =>
	PredefinedMenuItem.new({
		text: "Separator",
		item: "Separator",
	})

async function buildMoveToSubmenu({
	idPrefix,
	entries,
	workspacePath,
	sourcePaths,
	moveEntry,
	enabled,
}: {
	idPrefix: string
	entries: WorkspaceEntry[]
	workspacePath: string | null
	sourcePaths: string[]
	moveEntry: MoveEntryFn
	enabled: boolean
}): Promise<Submenu> {
	const destinations = workspacePath
		? collectMoveDestinations(entries, workspacePath, sourcePaths)
		: []
	const items =
		destinations.length === 0
			? [
					await MenuItem.new({
						id: `move-to-none-${idPrefix}`,
						text: "No folders available",
						enabled: false,
					}),
				]
			: await Promise.all(
					destinations.map((destination) =>
						MenuItem.new({
							id: `move-to-${destination.path}-${idPrefix}`,
							text: destination.label,
							enabled,
							action: async () => {
								for (const sourcePath of sourcePaths) {
									const moved = await moveEntry(sourcePath, destination.path, {
										onConflict: "auto-rename",
									})
									if (!moved) {
										toast.error(
											`Failed to move ${normalizePathSeparators(sourcePath).split("/").pop() ?? sourcePath}`,
											{ position: "bottom-left" },
										)
									}
								}
							},
						}),
					),
				)

	return Submenu.new({
		id: `move-to-submenu-${idPrefix}`,
		text: "Move to",
		enabled: enabled && destinations.length > 0,
		items,
	})
}

async function buildLastEditedItem(entry: WorkspaceEntry) {
	let modifiedAt = entry.modifiedAt
	if (!modifiedAt) {
		try {
			const info = await stat(entry.path)
			modifiedAt = info.mtime ?? undefined
		} catch {
			modifiedAt = undefined
		}
	}
	const text = formatLastEdited(modifiedAt)
	if (!text) return null
	return MenuItem.new({
		id: `last-edited-${entry.path}`,
		text,
		enabled: false,
	})
}

async function copyEntryLink(
	entry: WorkspaceEntry,
	workspacePath: string | null,
) {
	try {
		await clipboard.writeText(getEntryCopyLinkText(entry, workspacePath))
		toast.success("Link copied", { position: "bottom-left" })
	} catch (error) {
		console.error("Failed to copy link:", error)
		toast.error("Failed to copy link", { position: "bottom-left" })
	}
}

async function duplicateEntryWithToast(
	duplicateEntry: (sourcePath: string) => Promise<string | null>,
	sourcePath: string,
) {
	const newPath = await duplicateEntry(sourcePath).catch((error) => {
		console.error("Failed to duplicate entry:", error)
		return null
	})
	const newName =
		normalizePathSeparators(newPath ?? sourcePath)
			.split("/")
			.pop() ?? sourcePath
	if (newPath) {
		toast.success(`Duplicated "${newName}"`, { position: "bottom-left" })
	} else {
		toast.error("Failed to duplicate", { position: "bottom-left" })
	}
}

export const showEntryContextMenu = async ({
	entry,
	selectionPaths,
	openTabInNewTab,
	canRenameNoteWithAI,
	renameNotesWithAI,
	canMoveNotesWithAI,
	moveNotesWithAI,
	beginRenaming,
	handleDeleteEntries,
	hasLockedPathConflict,
	lookupEntryByPath,
	openImageEdit,
	openIconPicker,
	workspacePath,
	entries,
	moveEntry,
	duplicateEntry,
	pinnedDirectories,
	favoriteEntry,
	unfavoriteEntry,
}: EntryMenuOptions) => {
	try {
		const itemPromises: Promise<MenuItem | PredefinedMenuItem | Submenu>[] = []
		const targets = selectionPaths.length > 0 ? selectionPaths : [entry.path]
		const hasLockedTargets = hasLockedPathConflict(targets)
		const normalizedEntryPath = normalizePathSeparators(entry.path)
		const isFavorite = pinnedDirectories.includes(normalizedEntryPath)
		const isNote = entry.name.toLowerCase().endsWith(".md")
		const aiRenameTargets = collectAIRenameTargets(targets, (path) =>
			lookupEntryByPath(path),
		)
		const aiMoveTargets = Array.from(
			new Map(
				selectionPaths
					.map((path) => lookupEntryByPath(path))
					.filter((target): target is WorkspaceEntry =>
						Boolean(
							target &&
								!target.isDirectory &&
								target.name.toLowerCase().endsWith(".md"),
						),
					)
					.map((target) => [target.path, target]),
			).values(),
		)

		if (workspacePath && entry.path !== workspacePath) {
			itemPromises.push(
				MenuItem.new({
					id: `favorite-${entry.path}`,
					text: isFavorite ? "Remove from Favorites" : "Add to Favorites",
					action: async () => {
						if (isFavorite) {
							await unfavoriteEntry(normalizedEntryPath)
							return
						}
						await favoriteEntry(normalizedEntryPath)
					},
				}),
			)
		}

		itemPromises.push(
			MenuItem.new({
				id: `copy-link-${entry.path}`,
				text: "Copy Link",
				action: async () => {
					await copyEntryLink(entry, workspacePath)
				},
			}),
			MenuItem.new({
				id: `duplicate-${entry.path}`,
				text: "Duplicate",
				enabled: !hasLockedTargets,
				action: async () => {
					await duplicateEntryWithToast(duplicateEntry, entry.path)
				},
			}),
			separator(),
		)

		if (isImageFile(entry.name)) {
			itemPromises.push(
				MenuItem.new({
					id: `edit-image-${entry.path}`,
					text: "Edit Image",
					action: async () => {
						openImageEdit(entry.path)
					},
				}),
			)
		}

		if (isNote) {
			itemPromises.push(
				MenuItem.new({
					id: `open-new-tab-${entry.path}`,
					text: "Open in New Tab",
					action: async () => {
						await openTabInNewTab(entry.path)
					},
				}),
			)
		}

		itemPromises.push(
			buildMoveToSubmenu({
				idPrefix: `entry-${entry.path}`,
				entries,
				workspacePath,
				sourcePaths: targets,
				moveEntry,
				enabled: !hasLockedTargets,
			}),
			MenuItem.new({
				id: `rename-${entry.path}`,
				text: "Rename",
				enabled: !hasLockedTargets,
				action: async () => {
					beginRenaming(entry)
				},
			}),
			MenuItem.new({
				id: `set-icon-${entry.path}`,
				text: "Change Icon…",
				action: async () => {
					openIconPicker(entry.path)
				},
			}),
		)

		if (isNote) {
			itemPromises.push(
				MenuItem.new({
					id: `save-as-template-${entry.path}`,
					text: "Save as Template",
					action: async () => {
						if (!workspacePath) return
						try {
							await saveNoteAsTemplate(workspacePath, entry.path)
							toast.success(`Template saved successfully: ${entry.name}`, {
								position: "bottom-left",
							})
						} catch (error) {
							const errorMessage =
								error instanceof Error
									? error.message
									: "Failed to save template"
							toast.error(errorMessage, { position: "bottom-left" })
						}
					},
				}),
				separator(),
				MenuItem.new({
					id: `rename-ai-${entry.path}`,
					text: "Rename with AI",
					enabled:
						canRenameNoteWithAI &&
						aiRenameTargets.length > 0 &&
						!hasLockedTargets,
					action: async () => {
						try {
							await renameNotesWithAI(aiRenameTargets)
						} catch (error) {
							console.error("Failed to rename entry with AI:", error)
						}
					},
				}),
				MenuItem.new({
					id: `move-ai-${entry.path}`,
					text: "Move to Folder with AI",
					enabled:
						canMoveNotesWithAI && aiMoveTargets.length > 0 && !hasLockedTargets,
					action: async () => {
						try {
							await moveNotesWithAI(aiMoveTargets)
						} catch (error) {
							console.error("Failed to move entries with AI:", error)
						}
					},
				}),
			)
		}

		itemPromises.push(
			MenuItem.new({
				id: `reveal-${entry.path}`,
				text: REVEAL_LABEL,
				accelerator: REVEAL_ACCELERATOR,
				action: async () => {
					await revealInFileManager(entry.path, entry.isDirectory)
				},
			}),
		)

		if (selectionPaths.length > 0) {
			itemPromises.push(
				MenuItem.new({
					id: `copy-${entry.path}`,
					text: "Copy",
					accelerator: "CmdOrCtrl+C",
					action: async () => {
						await clipboard.writeFiles(selectionPaths)
					},
				}),
			)
		}

		itemPromises.push(
			MenuItem.new({
				id: `delete-${entry.path}`,
				text: "Move to Trash",
				accelerator: DELETE_ACCELERATOR,
				enabled: !hasLockedTargets,
				action: async () => {
					const deleteTargets =
						selectionPaths.length > 0 ? selectionPaths : [entry.path]
					await handleDeleteEntries(deleteTargets)
				},
			}),
		)

		const lastEditedItem = await buildLastEditedItem(entry)
		if (lastEditedItem) {
			itemPromises.push(separator(), Promise.resolve(lastEditedItem))
		}

		const items = await Promise.all(itemPromises)
		const menu = await Menu.new({ items })
		await menu.popup()
	} catch (error) {
		console.error("Failed to open context menu:", error)
	}
}

export const showDirectoryContextMenu = async ({
	directoryEntry,
	selectionPaths,
	beginRenaming,
	beginNewFolder,
	createNote,
	handleDeleteEntries,
	hasLockedPathConflict,
	openIconPicker,
	workspacePath,
	entries,
	moveEntry,
	duplicateEntry,
	pinnedDirectories,
	favoriteEntry,
	unfavoriteEntry,
	copyEntry,
}: DirectoryMenuOptions) => {
	const directoryPath = directoryEntry.path
	const normalizedDirectoryPath = normalizePathSeparators(directoryPath)
	const isWorkspaceRoot =
		workspacePath !== null &&
		normalizePathSeparators(directoryPath) ===
			normalizePathSeparators(workspacePath)
	const isFavorite = pinnedDirectories.includes(normalizedDirectoryPath)
	const targets = selectionPaths.length > 0 ? selectionPaths : [directoryPath]
	const hasLockedTargets = hasLockedPathConflict(targets)

	let clipboardFiles: string[] = []
	try {
		clipboardFiles = (await clipboard.readFiles()) || []
	} catch (_error) {
		// Ignore clipboard read failures so the rest of the menu still works.
	}

	try {
		const templateFiles = await getTemplateFiles(workspacePath)
		const items: Array<MenuItem | PredefinedMenuItem | Submenu> = []

		if (workspacePath && !isWorkspaceRoot) {
			items.push(
				await MenuItem.new({
					id: `favorite-directory-${normalizedDirectoryPath}`,
					text: isFavorite ? "Remove from Favorites" : "Add to Favorites",
					action: async () => {
						if (isFavorite) {
							await unfavoriteEntry(normalizedDirectoryPath)
							return
						}
						await favoriteEntry(normalizedDirectoryPath)
					},
				}),
			)
		}

		items.push(
			await MenuItem.new({
				id: `new-note-${normalizedDirectoryPath}`,
				text: "New Note",
				action: async () => {
					await createNote(directoryPath, { openTab: true })
				},
			}),
		)

		const templateMenuItems =
			templateFiles.length === 0
				? [
						await MenuItem.new({
							id: `template-none-${normalizedDirectoryPath}`,
							text: "No templates available",
							enabled: false,
						}),
					]
				: await Promise.all(
						templateFiles.map((template) =>
							MenuItem.new({
								id: `template-${template.path}-${normalizedDirectoryPath}`,
								text: template.name,
								action: async () => {
									try {
										const templateContent = await readTextFile(template.path)
										await createNote(directoryPath, {
											openTab: true,
											initialName: template.name,
											initialContent: templateContent,
										})
									} catch {
										toast.error("Failed to create note from template", {
											position: "bottom-left",
										})
									}
								},
							}),
						),
					)

		items.push(
			await Submenu.new({
				id: `new-note-from-template-${normalizedDirectoryPath}`,
				text: "New Note from Template",
				items: templateMenuItems,
			}),
			await MenuItem.new({
				id: `new-folder-${normalizedDirectoryPath}`,
				text: "New Folder",
				action: async () => {
					beginNewFolder(directoryPath)
				},
			}),
		)

		if (!isWorkspaceRoot) {
			items.push(
				await MenuItem.new({
					id: `duplicate-directory-${normalizedDirectoryPath}`,
					text: "Duplicate",
					enabled: !hasLockedTargets,
					action: async () => {
						await duplicateEntryWithToast(duplicateEntry, directoryPath)
					},
				}),
				await MenuItem.new({
					id: `copy-link-directory-${normalizedDirectoryPath}`,
					text: "Copy Link",
					action: async () => {
						await copyEntryLink(directoryEntry, workspacePath)
					},
				}),
				await separator(),
				await buildMoveToSubmenu({
					idPrefix: `directory-${normalizedDirectoryPath}`,
					entries,
					workspacePath,
					sourcePaths: targets,
					moveEntry,
					enabled: !hasLockedTargets,
				}),
			)
		}

		if (selectionPaths.length > 0) {
			items.push(
				await MenuItem.new({
					id: `copy-directory-${normalizedDirectoryPath}`,
					text: "Copy",
					accelerator: "CmdOrCtrl+C",
					action: async () => {
						await clipboard.writeFiles(selectionPaths)
					},
				}),
			)
		}

		if (clipboardFiles.length > 0) {
			items.push(
				await MenuItem.new({
					id: `paste-directory-${normalizedDirectoryPath}`,
					text: "Paste",
					accelerator: "CmdOrCtrl+V",
					action: async () => {
						for (const filePath of clipboardFiles) {
							try {
								await copyEntry(filePath, directoryPath)
							} catch (error) {
								console.error("Failed to paste file:", error)
								toast.error(
									`Failed to paste file: ${
										normalizePathSeparators(filePath).split("/").pop() ??
										filePath
									}`,
									{ position: "bottom-left" },
								)
							}
						}
					},
				}),
			)
		}

		items.push(
			await MenuItem.new({
				id: `reveal-directory-${normalizedDirectoryPath}`,
				text: REVEAL_LABEL,
				accelerator: REVEAL_ACCELERATOR,
				action: async () => {
					await revealInFileManager(directoryPath, true)
				},
			}),
		)

		if (!isWorkspaceRoot) {
			items.push(
				await MenuItem.new({
					id: `rename-directory-${directoryPath}`,
					text: "Rename",
					enabled: !hasLockedTargets,
					action: async () => {
						beginRenaming(directoryEntry)
					},
				}),
				await MenuItem.new({
					id: `set-icon-directory-${directoryPath}`,
					text: "Change Icon…",
					action: async () => {
						openIconPicker(directoryPath)
					},
				}),
			)
		}

		if (workspacePath && !isWorkspaceRoot) {
			items.push(
				await MenuItem.new({
					id: `delete-directory-${directoryPath}`,
					text: "Move to Trash",
					accelerator: DELETE_ACCELERATOR,
					enabled: !hasLockedTargets,
					action: async () => {
						const deleteTargets =
							selectionPaths.length > 0 ? selectionPaths : [directoryPath]
						await handleDeleteEntries(deleteTargets)
					},
				}),
			)
		}

		const lastEditedItem = await buildLastEditedItem(directoryEntry)
		if (lastEditedItem) {
			items.push(await separator(), lastEditedItem)
		}

		const menu = await Menu.new({ items })
		await menu.popup()
	} catch (error) {
		console.error("Failed to open context menu:", error)
	}
}
