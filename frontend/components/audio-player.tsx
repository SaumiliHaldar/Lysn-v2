"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, X, Download, Shuffle, Repeat } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAudioPlayer } from "@/contexts/audio-player-context";
import { displayName } from "@/lib/utils";

export function AudioPlayer() {
  const { 
    isPlayerOpen, 
    closePlayer, 
    currentAudio, 
    playlist, 
    isPlaying, 
    togglePlay, 
    progress, 
    duration, 
    currentTime, 
    volume, 
    isMuted, 
    seek, 
    handleVolumeChange, 
    toggleMute, 
    repeatMode, 
    cycleRepeat, 
    isShuffled, 
    toggleShuffle, 
    handleNext, 
    handlePrevious 
  } = useAudioPlayer();

  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [viewMode, setViewMode] = useState<'player' | 'chapters' | 'quiz'>('player');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSeek = (clientX: number) => {
    if (progressBarRef.current && duration > 0) {
      const rect = progressBarRef.current.getBoundingClientRect();
      const clickX = clientX - rect.left;
      const percentage = Math.max(0, Math.min(1, clickX / rect.width));
      const newTime = percentage * duration;
      seek(newTime);
    }
  };

  const handleProgressMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsDragging(true);
    handleSeek(e.clientX);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        handleSeek(e.clientX);
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (isDragging) {
        setIsDragging(false);
      }
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, duration]);

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || !isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDownload = () => {
    if (currentAudio?.url) {
        const link = document.createElement('a');
        link.href = currentAudio.url;
        link.download = currentAudio.title || 'audio';
        link.click();
    }
  };

  const handleAnswerSelect = (questionId: string, answer: string) => {
    if (showResults) return;
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const calculateScore = () => {
    if (!currentAudio) return 0;
    const allQuestions = currentAudio.chapters?.flatMap((c: any, ci: number) => 
      (c.quiz || []).map((q: any, qi: number) => ({ ...q, id: `${ci}-${qi}` }))
    ) || [];
    
    if (allQuestions.length === 0) return 0;
    
    const correctCount = allQuestions.filter(q => selectedAnswers[q.id] === q.a).length;
    return Math.round((correctCount / allQuestions.length) * 100);
  };

  if (!isPlayerOpen || !currentAudio) return null;

  const tabs = [
    { id: "player", label: "Player" },
    { id: "chapters", label: "Chapters" },
    { id: "quiz", label: "Quiz" },
  ] as const;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 pointer-events-none z-50">
        {/* Backdrop for mobile */}
        {isMobile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 bg-black/60 pointer-events-auto"
            onClick={closePlayer}
          />
        )}

        <motion.div
          initial={isMobile ? { y: "100%", opacity: 0 } : { x: 400, opacity: 0 }}
          animate={isMobile ? { y: 0, opacity: 1 } : { x: 0, opacity: 1 }}
          exit={isMobile ? { y: "100%", opacity: 0 } : { x: 400, opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={`absolute pointer-events-auto bg-card overflow-hidden ${
            isMobile
              ? "inset-0 h-[100dvh]"
              : "right-0 top-0 h-screen w-80 border-l border-border"
          }`}
        >
          <div className="flex flex-col h-full">
            {/* Tabs and close */}
            <div className="flex items-center justify-between gap-3 border-b border-border p-4">
              <div role="tablist" className="flex items-center gap-1 rounded-lg bg-secondary p-1">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={viewMode === t.id}
                    onClick={() => setViewMode(t.id)}
                    className={`h-7 rounded-md px-3 text-xs font-medium transition-colors ${
                      viewMode === t.id ? "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                onClick={closePlayer}
                aria-label="Close player"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className={`flex flex-col flex-1 overflow-hidden ${isMobile ? "px-6 pb-6" : "p-6"}`}>
              <div className="flex-1 overflow-hidden mb-6 mt-4">
                <AnimatePresence mode="wait">
                  {viewMode === "player" && (
                    <motion.div
                      key="player"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col h-full items-center justify-center text-center"
                    >
                      {/* paper cover, same as the web player */}
                      <div className="aspect-[4/5] w-full max-w-[220px] mb-8 rounded-lg bg-[#f6ede9] p-5 flex flex-col text-left shadow-[0_16px_32px_-16px_rgba(80,24,84,0.24)]" aria-hidden>
                        <p className="font-serif text-lg leading-snug text-[#2e1a2b] line-clamp-3">{displayName(currentAudio.title)}</p>
                        <div className="mt-auto space-y-2">
                          {[92, 84, 96, 70, 88, 60].map((w, i) => (
                            <div key={i} className={`h-1.5 rounded-full ${i === 3 ? "bg-[var(--primary)]" : "bg-[#2e1a2b]/15"}`} style={{ width: `${w}%` }} />
                          ))}
                        </div>
                      </div>
                      <h3 className="text-lg font-medium truncate mb-1 w-full px-4">{displayName(currentAudio.title)}</h3>
                      <p className="text-sm text-muted-foreground">Now playing</p>
                    </motion.div>
                  )}

                  {viewMode === "chapters" && (
                    <motion.div
                      key="chapters"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col h-full overflow-y-auto"
                    >
                      <h4 className="mb-4 font-serif text-xl text-foreground">Chapters</h4>
                      <ol className="space-y-1">
                        {currentAudio.chapters?.map((chapter: any, i: number) => {
                          const chapters = currentAudio.chapters || [];
                          const nextStart = chapters[i + 1]?.start_time || duration;
                          const isActive = currentTime >= (chapter.start_time || 0) && currentTime < nextStart;
                          const canSeek = chapter.start_time !== undefined;
                          return (
                            <li key={i}>
                              <button
                                type="button"
                                disabled={!canSeek}
                                onClick={() => canSeek && seek(chapter.start_time)}
                                aria-current={isActive ? "true" : undefined}
                                className={`w-full rounded-lg p-3 text-left transition-colors disabled:cursor-default ${isActive ? "bg-secondary" : "hover:bg-secondary/60"}`}
                              >
                                <div className="flex items-baseline gap-3">
                                  <span className={`font-mono text-xs tabular-nums ${isActive ? "text-primary" : "text-muted-foreground"}`}>{String(i + 1).padStart(2, "0")}</span>
                                  <h5 className={`flex-1 text-sm font-medium ${isActive ? "text-primary" : "text-foreground"}`}>{chapter.title}</h5>
                                  {canSeek && <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatTime(chapter.start_time)}</span>}
                                </div>
                                <p className="mt-1.5 pl-8 text-sm leading-relaxed text-muted-foreground">{chapter.summary}</p>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                      {(!currentAudio.chapters || currentAudio.chapters.length === 0) && (
                        <p className="py-12 text-center text-sm text-muted-foreground">No chapters for this file</p>
                      )}
                    </motion.div>
                  )}

                  {viewMode === "quiz" && (
                    <motion.div
                      key="quiz"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col h-full overflow-y-auto"
                    >
                      <h4 className="mb-4 font-serif text-xl text-foreground">Quiz</h4>
                      {showResults && (
                        <div className="mb-6 rounded-xl border border-border bg-secondary p-5 text-center">
                          <p className="text-sm text-muted-foreground">
                            {calculateScore() >= 80 ? "Well done" : calculateScore() >= 50 ? "Good progress" : "Worth another listen"}
                          </p>
                          <p className="mt-1 font-serif text-5xl tabular-nums text-foreground">{calculateScore()}%</p>
                          <button
                            onClick={() => { setShowResults(false); setSelectedAnswers({}); }}
                            className="mt-4 inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                          >
                            Try again
                          </button>
                        </div>
                      )}
                      <div className="space-y-4">
                        {currentAudio.chapters?.flatMap((c: any, ci: number) =>
                          (c.quiz || []).map((q: any, qi: number) => ({ ...q, id: `${ci}-${qi}` }))
                        ).map((q: any, i: number) => (
                          <div key={q.id} className="rounded-xl border border-border p-4">
                            <p className="mb-3 text-sm font-medium text-foreground">
                              <span className="mr-2 font-mono text-xs tabular-nums text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                              {q.q}
                            </p>
                            <div className="space-y-1.5">
                              {q.options?.map((opt: string, k: number) => {
                                const isSelected = selectedAnswers[q.id] === opt;
                                const isCorrect = opt === q.a;
                                const state = showResults
                                  ? isCorrect
                                    ? "border-[#2f8a5f]/40 bg-[#2f8a5f]/10 text-[#1f6b47]"
                                    : isSelected
                                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                                      : "border-border text-muted-foreground"
                                  : isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border text-foreground hover:bg-secondary";
                                return (
                                  <button
                                    key={k}
                                    disabled={showResults}
                                    aria-pressed={isSelected}
                                    onClick={() => handleAnswerSelect(q.id, opt)}
                                    className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ${state}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                      {!showResults && currentAudio.chapters?.some((c: any) => c.quiz?.length > 0) && (
                        <button
                          onClick={() => setShowResults(true)}
                          className="mt-4 h-10 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary/90 active:scale-[0.98]"
                        >
                          See results
                        </button>
                      )}
                      {(!currentAudio.chapters || !currentAudio.chapters.some((c: any) => c.quiz?.length > 0)) && (
                        <p className="py-12 text-center text-sm text-muted-foreground">No quiz for this file</p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Controls, always visible */}
              <div className="flex-shrink-0 space-y-6">
                <div>
                  <div
                    ref={progressBarRef}
                    className="h-1.5 bg-secondary rounded-full cursor-pointer group relative"
                    onMouseDown={handleProgressMouseDown}
                  >
                    <motion.div className="absolute h-full bg-primary rounded-full pointer-events-none" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-xs tabular-nums text-muted-foreground">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    onClick={toggleShuffle}
                    aria-label="Shuffle"
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors active:scale-[0.97] ${isShuffled ? "text-primary bg-primary/10" : "text-muted-foreground hover:bg-secondary"}`}
                  >
                    <Shuffle className="h-4 w-4" strokeWidth={1.5} />
                  </button>

                  <div className="flex items-center gap-4">
                    <button onClick={handlePrevious} aria-label="Previous" className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary active:scale-[0.97]">
                      <SkipBack className="h-5 w-5" strokeWidth={1.5} />
                    </button>
                    <button
                      onClick={togglePlay}
                      aria-label={isPlaying ? "Pause" : "Play"}
                      className="flex h-14 w-14 items-center justify-center rounded-full bg-foreground text-background transition-[background-color,transform] hover:bg-foreground/90 active:scale-[0.97]"
                    >
                      {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5" />}
                    </button>
                    <button onClick={handleNext} aria-label="Next" className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary active:scale-[0.97]">
                      <SkipForward className="h-5 w-5" strokeWidth={1.5} />
                    </button>
                  </div>

                  <button
                    onClick={cycleRepeat}
                    aria-label="Repeat"
                    className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors active:scale-[0.97] ${repeatMode !== "off" ? "text-primary bg-primary/10" : "text-muted-foreground hover:bg-secondary"}`}
                  >
                    <Repeat className="h-4 w-4" strokeWidth={1.5} />
                    {repeatMode === "one" && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-medium text-primary-foreground">1</span>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-4 border-t border-border pt-4">
                  <div className="flex flex-1 items-center gap-2">
                    <button onClick={toggleMute} aria-label={isMuted ? "Unmute" : "Mute"} className="text-muted-foreground transition-colors hover:text-foreground">
                      {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" strokeWidth={1.5} /> : <Volume2 className="h-4 w-4" strokeWidth={1.5} />}
                    </button>
                    <input
                      type="range" min="0" max="1" step="0.01"
                      aria-label="Volume"
                      value={isMuted ? 0 : volume}
                      onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                      className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-secondary accent-[var(--primary)]"
                    />
                  </div>
                  <button onClick={handleDownload} aria-label="Download" className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
                    <Download className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
