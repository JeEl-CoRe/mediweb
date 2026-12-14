import * as React from "react";
import { Layers, ShieldCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface SectionPlaceholderProps {
  title: string;
  description: string;
  phaseLabel: string;
  plannedItems: readonly string[];
}

export function SectionPlaceholder({
  title,
  description,
  phaseLabel,
  plannedItems,
}: SectionPlaceholderProps): React.JSX.Element {
  return (
    <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
      <CardHeader className="px-6 pb-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand/30 bg-accent-dim px-2.5 py-1 font-mono text-[11px] text-brand">
            <Layers className="size-3" />
            {phaseLabel}
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl border border-surface-border bg-elevated px-2.5 py-1 text-[11px] text-state-success">
            <ShieldCheck className="size-3" />
            Role-Locked Route Active
          </span>
        </div>
        <CardTitle className="text-lg font-semibold text-copy-primary">
          {title}
        </CardTitle>
        <CardDescription className="text-xs text-copy-muted">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6">
        <ul className="space-y-2">
          {plannedItems.map((item) => (
            <li
              key={item}
              className="rounded-xl border border-surface-border bg-elevated px-3.5 py-2.5 text-xs text-copy-secondary"
            >
              {item}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
