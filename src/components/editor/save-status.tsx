import { AlertCircle, Check, CircleDot, Loader2 } from "lucide-react";
import type { SaveStatus } from "./use-document-save";

const VIEW: Record<SaveStatus, { text: string; icon: React.ReactNode; tone: string }> = {
  saved: { text: "Saved", icon: <Check aria-hidden />, tone: "text-slate-500" },
  unsaved: { text: "Unsaved changes", icon: <CircleDot aria-hidden />, tone: "text-amber-700" },
  saving: { text: "Saving…", icon: <Loader2 className="animate-spin" aria-hidden />, tone: "text-slate-500" },
  error: { text: "Save failed", icon: <AlertCircle aria-hidden />, tone: "text-red-700" },
  conflict: { text: "Not saved: conflict", icon: <AlertCircle aria-hidden />, tone: "text-red-700" },
};

// Live region so screen readers hear save progress.
export function SaveStatusBadge({ status }: { status: SaveStatus }) {
  const v = VIEW[status];
  return (
    <span role="status" aria-live="polite" className={`flex items-center gap-1.5 text-xs font-medium [&>svg]:size-3.5 ${v.tone}`}>
      {v.icon}
      {v.text}
    </span>
  );
}
