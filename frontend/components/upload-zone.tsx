"use client";

import { useState, useCallback, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Loader2, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import { toast } from "sonner";

interface UploadZoneProps {
  onSuccess: (audioId: string) => void;
}

export function UploadZone({ onSuccess }: UploadZoneProps) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [loadingStage, setLoadingStage] = useState(0);

  const stages = [
    "Scanning the document",
    "Extracting the text",
    "Structuring chapters",
    "Writing a study quiz"
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status === "uploading") {
      setLoadingStage(0);
      interval = setInterval(() => {
        setLoadingStage((prev) => (prev + 1) % stages.length);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [status]);

  const handleUpload = async (fileToUpload: File) => {
    setStatus("uploading");
    setLoadingStage(0);
    try {
      // 1. Initial Upload
      const res = await api.pdf.upload(fileToUpload) as { id: string, status: string, audio_id?: string };
      const metadataId = res.id;

      // 1a. Cache hit? Instant success!
      if (res.status === "completed" && res.audio_id) {
          setStatus("success");
          toast.success("Audio ready", {
            description: `"${fileToUpload.name}" was converted before, so the saved audio was reused`,
          });
          onSuccess(res.audio_id);
          setTimeout(() => {
            setFile(null);
            setStatus("idle");
          }, 2000);
          return;
      }

      // 2. Poll for status (only if it wasn't a cache hit)
      let isCompleted = false;
      let finalAudioId = "";

      while (!isCompleted) {
        // Wait 3 seconds between polls
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        const statusRes = await api.audio.getStatus(metadataId) as { status: string, audio_id: string, error?: string };
        
        if (statusRes.status === "completed") {
          isCompleted = true;
          finalAudioId = statusRes.audio_id;
        } else if (statusRes.status === "error") {
          throw new Error(statusRes.error || "Background processing failed");
        }
        // If still processing, loop repeats
      }

      setStatus("success");
      toast.success("Audio ready", {
        description: `"${fileToUpload.name}" has been converted to audio successfully.`,
      });
      onSuccess(finalAudioId);
      setTimeout(() => {
        setFile(null);
        setStatus("idle");
      }, 2000);
    } catch (err: any) {
      setStatus("error");
      toast.error("Conversion failed", {
        description: err.message || "Failed to convert PDF to audio. Please try again.",
      });
      setFile(null);
      setStatus("idle");
    }
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const droppedFile = acceptedFiles[0];
      setFile(droppedFile);
      handleUpload(droppedFile); // Start instantly!
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
    disabled: status === "uploading",
  });

  return (
    <div className="w-full">
      <div
        {...getRootProps()}
        className={`relative cursor-pointer overflow-hidden rounded-2xl border border-dashed p-8 sm:p-12 transition-colors min-h-[280px] flex items-center justify-center ${
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-foreground/15 bg-card hover:border-foreground/30"
        } ${status === "uploading" ? "cursor-wait" : ""}`}
      >
        <input {...getInputProps()} />

        <AnimatePresence mode="wait">
          {status === "idle" && !file && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center"
            >
              <Upload className="mb-4 h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
              <h3 className="text-base font-medium">Drop a PDF here</h3>
              <p className="mt-1 text-sm text-muted-foreground">Conversion starts as soon as you drop it</p>
              <p className="mt-4 font-mono text-xs text-muted-foreground">PDF · up to 10 MB</p>
            </motion.div>
          )}

          {status === "uploading" && (
            <motion.div
              key="uploading"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center"
            >
              <Loader2 className="mb-4 h-5 w-5 animate-spin text-primary" strokeWidth={1.5} />
              <p className="text-base font-medium text-foreground">{stages[loadingStage]}</p>
              <p className="mt-1 max-w-xs truncate font-mono text-xs text-muted-foreground">{file?.name}</p>
            </motion.div>
          )}

          {status === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center text-center"
            >
              <CheckCircle2 className="mb-4 h-5 w-5 text-[#2f8a5f]" strokeWidth={1.5} />
              <h3 className="text-base font-medium">Conversion complete</h3>
              <p className="mt-1 text-sm text-muted-foreground">Adding it to your library</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
