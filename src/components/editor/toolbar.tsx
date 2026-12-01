"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold, Heading1, Heading2, Heading3, Italic, List, ListOrdered, Pilcrow, Redo2, Underline, Undo2,
} from "lucide-react";

type ButtonSpec = {
  label: string;
  shortcut?: string;
  icon: ReactNode;
  active?: boolean;
  disabled?: boolean;
  run: () => void;
};

// Accessible formatting toolbar: role="toolbar", arrow-key navigation, aria-pressed active states.
export function Toolbar({ editor }: { editor: Editor }) {
  const ref = useRef<HTMLDivElement>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      paragraph: e.isActive("paragraph"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const groups: ButtonSpec[][] = [
    [
      { label: "Undo", shortcut: "Ctrl+Z", icon: <Undo2 />, disabled: !s.canUndo, run: () => chain().undo().run() },
      { label: "Redo", shortcut: "Ctrl+Shift+Z", icon: <Redo2 />, disabled: !s.canRedo, run: () => chain().redo().run() },
    ],
    [
      { label: "Normal text", icon: <Pilcrow />, active: s.paragraph, run: () => chain().setParagraph().run() },
      { label: "Heading 1", shortcut: "Ctrl+Alt+1", icon: <Heading1 />, active: s.h1, run: () => chain().toggleHeading({ level: 1 }).run() },
      { label: "Heading 2", shortcut: "Ctrl+Alt+2", icon: <Heading2 />, active: s.h2, run: () => chain().toggleHeading({ level: 2 }).run() },
      { label: "Heading 3", shortcut: "Ctrl+Alt+3", icon: <Heading3 />, active: s.h3, run: () => chain().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: "Bold", shortcut: "Ctrl+B", icon: <Bold />, active: s.bold, run: () => chain().toggleBold().run() },
      { label: "Italic", shortcut: "Ctrl+I", icon: <Italic />, active: s.italic, run: () => chain().toggleItalic().run() },
      { label: "Underline", shortcut: "Ctrl+U", icon: <Underline />, active: s.underline, run: () => chain().toggleUnderline().run() },
    ],
    [
      { label: "Bulleted list", shortcut: "Ctrl+Shift+8", icon: <List />, active: s.bullet, run: () => chain().toggleBulletList().run() },
      { label: "Numbered list", shortcut: "Ctrl+Shift+7", icon: <ListOrdered />, active: s.ordered, run: () => chain().toggleOrderedList().run() },
    ],
  ];

  // Left/Right/Home/End move focus between toolbar buttons.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
    e.preventDefault();
  }

  return (
    <div
      ref={ref} role="toolbar" aria-label="Formatting" onKeyDown={onKeyDown}
      className="flex flex-wrap items-center gap-1 rounded-xl border md:rounded-full border-slate-200 bg-white px-2 py-1 shadow-sm"
    >
      {groups.map((group, gi) => (
        <div key={gi} className="flex items-center gap-0.5 border-slate-200 [&:not(:first-child)]:border-l [&:not(:first-child)]:pl-1">
          {group.map((b) => (
            <button
              key={b.label} type="button" onClick={b.run} disabled={b.disabled}
              // Keep focus + selection in the editor on mouse clicks (keyboard users still tab here).
              onMouseDown={(e) => e.preventDefault()}
              aria-label={b.label} aria-pressed={b.active === undefined ? undefined : b.active}
              title={b.shortcut ? `${b.label} (${b.shortcut})` : b.label}
              className={`flex size-8 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-35 disabled:hover:bg-transparent [&>svg]:size-4 ${
                b.active ? "bg-blue-100 text-blue-800 hover:bg-blue-100" : ""
              }`}
            >
              {b.icon}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
