"use client";

import type { ReactNode } from "react";
import { parseNameList } from "@/lib/name-list";
import { inputClass } from "./ui";

/** A box for typing or pasting several names at once; each name it reads shows as a chip below. */
export function NameListField({
  label,
  placeholder,
  value,
  onChange,
  className = "mt-5 block first-of-type:mt-0",
}: {
  label: ReactNode;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  className?: string;
}) {
  const names = parseNameList(value);
  return (
    <label className={className}>
      <span className="mb-2 block font-medium">{label}</span>
      <textarea
        className={`${inputClass} min-h-14 py-2`}
        rows={2}
        maxLength={300}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {names.length > 0 && (
        <span className="mt-2 flex flex-wrap gap-1.5" aria-label={`זיהינו: ${names.join(", ")}`}>
          {names.map((n) => (
            <span key={n} className="rounded-full bg-lavender-soft px-3 py-0.5 text-sm">
              {n}
            </span>
          ))}
        </span>
      )}
    </label>
  );
}
