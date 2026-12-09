import { ListTreeIcon } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

type OutlineItem = { id: number; level: number; text: string; element: HTMLElement }

export function OutlinePanel({ root }: { root: HTMLElement | null }) {
  const [items, setItems] = useState<OutlineItem[]>([])

  useEffect(() => {
    if (!root) return
    const update = () => {
      const headings = Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6"))
      setItems(headings.map((element, id) => ({
        id, level: Number(element.tagName.slice(1)), text: element.innerText.trim(), element,
      })).filter((item) => item.text.length > 0))
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(root, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [root])

  const navigateToHeading = useCallback((element: HTMLElement) => {
    element.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [])

  if (items.length === 0) return null
  return (
    <aside className="hidden w-56 shrink-0 border-l border-border/60 bg-background/70 xl:flex xl:flex-col">
      <div className="flex h-10 items-center gap-2 border-b border-border/50 px-3 text-xs font-medium text-muted-foreground">
        <ListTreeIcon className="size-3.5" aria-hidden />
        <span>On this page</span>
        <span className="ml-auto tabular-nums">{items.length}</span>
      </div>
      <nav aria-label="Document outline" className="min-h-0 flex-1 overflow-y-auto p-2">
        <ol className="space-y-0.5">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => navigateToHeading(item.element)} title={item.text}
                className="w-full truncate rounded-md py-1.5 pr-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                style={{ paddingLeft: (item.level - 1) * 10 + 8 }}>
                {item.text}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </aside>
  )
}