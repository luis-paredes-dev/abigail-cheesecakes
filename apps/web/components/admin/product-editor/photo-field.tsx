"use client";

import { ImagePlus, LoaderCircle } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { productImageUrl } from "@/lib/product-images";
import { uploadProductImage } from "@/lib/upload-product-image";
import { cn } from "@/lib/utils";

type Props = {
  imagePath: string | null;
  onChange: (imagePath: string | null) => void;
  /** Lets the editor disable Save while a photo is still uploading. */
  onUploadingChange: (isUploading: boolean) => void;
};

/**
 * Tap to choose a photo, or drag one onto the box (computer). The photo uploads
 * straight away, but the cheesecake only uses it once Abigail presses Save.
 */
export function PhotoField({ imagePath, onChange, onUploadingChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  // A local preview of the chosen file, so it shows instantly while uploading.
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Free the browser's memory for an old preview.
  useEffect(() => {
    return () => {
      if (localPreview) {
        URL.revokeObjectURL(localPreview);
      }
    };
  }, [localPreview]);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("That isn't a photo. Please choose a JPG, PNG or WebP image.");
      return;
    }
    setError(null);
    setLocalPreview(URL.createObjectURL(file));
    setIsUploading(true);
    onUploadingChange(true);
    try {
      onChange(await uploadProductImage(file));
    } catch (uploadError) {
      setLocalPreview(null);
      setError(
        uploadError instanceof Error ? uploadError.message : "Upload failed. Please try again.",
      );
    } finally {
      setIsUploading(false);
      onUploadingChange(false);
    }
  }

  function removePhoto() {
    setLocalPreview(null);
    setError(null);
    onChange(null);
  }

  const src = localPreview ?? (imagePath ? productImageUrl(imagePath) : null);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragOver(false);
          const file = event.dataTransfer.files[0];
          if (file) {
            void handleFile(file);
          }
        }}
        disabled={isUploading}
        aria-label={src ? "Change photo" : "Add a photo"}
        className={cn(
          "relative aspect-square w-full max-w-64 shrink-0 overflow-hidden rounded-xl border-2 border-dashed bg-secondary/40 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          isDragOver ? "border-primary bg-secondary" : "border-input hover:border-primary",
          src && "border-solid",
        )}
      >
        {src ? (
          <Image
            src={src}
            alt=""
            fill
            sizes="256px"
            unoptimized={src.startsWith("blob:")}
            className="object-cover"
          />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
            <ImagePlus aria-hidden="true" className="size-8 text-primary" />
            <span className="font-medium">Tap to add a photo</span>
            <span className="text-sm text-muted-foreground">or drag one here</span>
          </span>
        )}
        {isUploading && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/70 text-sm font-medium">
            <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-primary" />
            Uploading…
          </span>
        )}
      </button>

      <div className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Square photos look best; the site crops them to a square. Big phone photos are shrunk
          automatically.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
          >
            {src ? "Replace photo" : "Choose photo"}
          </Button>
          {src && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={removePhoto}
              disabled={isUploading}
            >
              Remove photo
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            void handleFile(file);
          }
          // Allows choosing the same file again after removing it.
          event.target.value = "";
        }}
      />
    </div>
  );
}
