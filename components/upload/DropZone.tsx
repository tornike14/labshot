"use client";

import { useCallback, useRef, useState } from "react";

const MAX_BYTES = 4 * 1024 * 1024;

export function DropZone({
  onImage,
  compact,
  disabled,
}: {
  onImage: (dataUrl: string) => void;
  compact: boolean;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setError("Drop an image file.");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError("Image is over the 4MB limit. Resize and retry.");
        return;
      }
      setError(null);
      const reader = new FileReader();
      reader.onload = () => onImage(reader.result as string);
      reader.readAsDataURL(file);
    },
    [onImage]
  );

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !disabled) inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) handleFile(e.dataTransfer.files[0]);
        }}
        className={`cursor-pointer rounded-xl border transition-colors ${
          dragging
            ? "border-accent bg-accent-soft"
            : "border-border bg-card hover:border-accent/50"
        } ${disabled ? "pointer-events-none opacity-60" : ""} ${
          compact
            ? "flex items-center gap-3 px-4 py-2.5"
            : "flex flex-col items-center gap-2 px-6 py-14"
        }`}
      >
        {compact ? (
          <>
            <span className="text-sm text-muted">
              Drop another page or click to replace
            </span>
          </>
        ) : (
          <>
            <span className="text-base font-medium">
              Drop a notebook page photo
            </span>
            <span className="text-sm text-muted">
              or click to choose. JPG or PNG, up to 4MB
            </span>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-accent">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0] ?? undefined)}
      />
    </div>
  );
}
