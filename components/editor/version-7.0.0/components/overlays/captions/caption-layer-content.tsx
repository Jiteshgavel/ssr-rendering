import React from "react";
import { useCurrentFrame } from "remotion";
import { Caption, CaptionOverlay, CaptionWord } from "../../../types";
import { defaultCaptionStyles } from "./caption-settings";
import { animationTemplates } from "../../../templates/animation-templates";

interface CaptionLayerContentProps {
  overlay: CaptionOverlay;
}

export const CaptionLayerContent: React.FC<CaptionLayerContentProps> = ({
  overlay,
}) => {
  const frame = useCurrentFrame();
  const fps = 30;
  // Use precise frame-to-ms conversion to avoid rounding errors
  // Frame is 0-indexed, so frame 0 = 0ms, frame 1 = 33.333...ms at 30fps
  const frameMs = (frame * 1000) / fps;
  const styles = overlay.styles || defaultCaptionStyles;
  
  // Early trigger offset: start highlighting slightly before word starts for better sync
  // This compensates for frame calculation precision and makes highlights feel more responsive
  const earlyTriggerOffset = 50; // 50ms earlier

  // 🟢 Scaling for stretched timeline
  // Only apply scaling if durationScale is explicitly set (not undefined)
  // When undefined or 1, use original timings without scaling to preserve accuracy
  const userScale = overlay.styles?.durationScale;
  
  // Use original captions if no scaling is needed, otherwise apply scaling
  const captionsToUse = userScale !== undefined && userScale !== 1
    ? (() => {
        const overlayDurationMs = (overlay.durationInFrames / fps) * 1000;
        const lastCaption = overlay.captions[overlay.captions.length - 1];
        const originalDurationMs = lastCaption?.endMs || overlayDurationMs;
        const scale = userScale ?? overlayDurationMs / originalDurationMs;
        
        return overlay.captions.map((cap) => ({
          ...cap,
          startMs: cap.startMs * scale,
          endMs: cap.endMs * scale,
          words: cap.words.map((w) => ({
            ...w,
            startMs: w.startMs * scale,
            endMs: w.endMs * scale,
          })),
        }));
      })()
    : overlay.captions; // Use original timings when scale is undefined or 1

  // Find the current caption that contains the current time
  const currentCaption = captionsToUse.find(
    (caption) => frameMs >= caption.startMs && frameMs <= caption.endMs
  );

  if (!currentCaption) return null;

  // Get display mode from styles (default to "multiple")
  const displayMode = styles.displayMode || "multiple";

  // Filter words based on display mode
  let wordsToShow: CaptionWord[] = [];
  
  if (displayMode === "single") {
    // Show only the currently spoken word (with early trigger)
    wordsToShow = currentCaption.words.filter(
      (word) => frameMs >= word.startMs - earlyTriggerOffset && frameMs <= word.endMs
    );
  } else if (displayMode === "multiple") {
    // Show multiple words (3-5 words around current time)
    // Use unscaled timings directly for accurate word detection
    const currentWordIndex = currentCaption.words.findIndex(
      (word) => frameMs >= word.startMs - earlyTriggerOffset && frameMs <= word.endMs
    );
    
    if (currentWordIndex !== -1) {
      // Show 2 words before, current word, and 2 words after (5 total)
      const startIndex = Math.max(0, currentWordIndex - 2);
      const endIndex = Math.min(currentCaption.words.length - 1, currentWordIndex + 2);
      wordsToShow = currentCaption.words.slice(startIndex, endIndex + 1);
    } else {
      // Fallback: show words that are currently active (with early trigger)
      wordsToShow = currentCaption.words.filter(
        (word) => frameMs >= word.startMs - earlyTriggerOffset && frameMs <= word.endMs
      );
    }
  } else if (displayMode === "full") {
    // Show all words in the current caption
    wordsToShow = currentCaption.words;
  }

  // If no words to show, don't render anything
  if (wordsToShow.length === 0) return null;

  const alignmentMap: Record<string, string> = {
    left: "flex-start",
    center: "center",
    right: "flex-end",
  };

  const isExitPhase = frame >= overlay.durationInFrames - 30;

  const renderWords = (words: CaptionWord[]) => {
    return words.map((word, index) => {
      const highlightStyle =
        styles.highlightStyle || defaultCaptionStyles.highlightStyle || {};

      // how long highlight should last after end (ms)
      const linger = highlightStyle.linger ?? 0;

      // Highlight with early trigger for better sync with audio
      const isHighlighted =
        frameMs >= word.startMs - earlyTriggerOffset && frameMs <= word.endMs + linger;

      // real word duration
      const wordDurationMs = word.endMs - word.startMs;

      // smooth progress between 0 → 1 during word's life
      // Account for early trigger in progress calculation
      const adjustedStartMs = word.startMs - earlyTriggerOffset;
      const progress = isHighlighted
        ? Math.min(Math.max((frameMs - adjustedStartMs) / (wordDurationMs + earlyTriggerOffset || 1), 0), 1)
        : 0;

      // frame-relative timings
      const wordStartFrame = Math.floor((word.startMs / 1000) * fps);
      const wordEndFrame = Math.floor((word.endMs / 1000) * fps);
      const wordFrame = frame - wordStartFrame;
      const wordDuration = Math.max(wordEndFrame - wordStartFrame, 1);

      const enterAnimation =
        !isExitPhase && styles.animation?.enter
          ? animationTemplates[styles.animation.enter]?.enter(
              wordFrame,
              wordDuration
            )
          : {};
      const exitAnimation =
        isExitPhase && styles.animation?.exit
          ? animationTemplates[styles.animation.exit]?.exit(
              wordFrame,
              wordDuration
            )
          : {};

      return (
        <span
          key={`${word.word}-${index}`}
          className="inline-block transition-all duration-75"
          style={{
            fontFamily: styles.fontFamily,
            fontSize: styles.fontSize,
            fontWeight: isHighlighted
              ? highlightStyle.fontWeight ?? 700
              : styles.fontWeight ?? 400,
            color: isHighlighted
              ? highlightStyle.color ?? "#ffffff"
              : styles.color ?? "#ffffff",
            backgroundColor: isHighlighted
              ? highlightStyle.backgroundColor ?? "rgba(59, 130, 246, 0.8)"
              : "transparent",
            letterSpacing: styles.letterSpacing || "0em",
            wordSpacing: styles.wordSpacing || "0em",
            textShadow: isHighlighted
              ? highlightStyle.textShadow ?? "2px 2px 4px rgba(0, 0, 0, 0.8)"
              : styles.textShadow ?? "1px 1px 2px rgba(0, 0, 0, 0.5)",
            padding: isHighlighted ? "6px 12px" : "4px 8px",
            borderRadius: isHighlighted ? "8px" : "4px",
            opacity: isHighlighted ? 1 : 0.9,
            transform: isHighlighted
              ? `scale(${1 + ((highlightStyle.scale ?? 1.05) - 1) * progress})`
              : "scale(1)",
            margin: "0 3px",
            border: isHighlighted ? "2px solid rgba(255, 255, 255, 0.3)" : "none",
            ...(isExitPhase ? exitAnimation : enterAnimation),
          }}
        >
          {word.word}
        </span>
      );
    });
  };

  return (
    <div
      className="absolute inset-0 flex items-end p-4"
      style={{
        width: "100%",
        height: "100%",
        fontFamily: styles.fontFamily,
        fontSize: styles.fontSize,
        fontWeight: styles.fontWeight,
        color: styles.color,
        letterSpacing: styles.letterSpacing || "0em",
        wordSpacing: styles.wordSpacing || "0em",
        textShadow: styles.textShadow,
        minHeight: "60px", // Ensure minimum height for readability
        paddingBottom: "60px", // Add extra padding at bottom for better visibility
        pointerEvents: "none", // Don't block pointer events on empty areas
      }}
    >
      <div
        className="leading-relaxed tracking-wide max-w-full"
        style={{
          whiteSpace: "pre-wrap",
          width: "100%",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: alignmentMap[styles.textAlign || "center"],
          alignItems: "center",
          gap: "4px",
          maxWidth: "100%",
          overflow: "hidden",
          pointerEvents: "auto", // Allow pointer events on the text area
        }}
      >
        {renderWords(wordsToShow)}
      </div>
    </div>
  );
};
