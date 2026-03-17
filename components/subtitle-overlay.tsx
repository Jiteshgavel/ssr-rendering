"use client";

import React, { useState, useEffect, useRef } from 'react';
import { CaptionOverlay } from './editor/version-7.0.0/types';

interface SubtitleOverlayProps {
  videoSrc: string;
  utterances: any[];
  audioUrl?: string;
  captionOverlay?: CaptionOverlay;
}

export function SubtitleOverlay({ videoSrc, utterances, audioUrl, captionOverlay }: SubtitleOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentSubtitle, setCurrentSubtitle] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const time = video.currentTime * 1000; // Convert to milliseconds
      setCurrentTime(time);
      
      // Find current subtitle based on time
      const subtitle = utterances.find(
        (utterance) => time >= utterance.start && time <= utterance.end
      );
      setCurrentSubtitle(subtitle);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
    };
  }, [utterances]);

  return (
    <div className="relative bg-black rounded-lg overflow-hidden">
      {/* Video Player */}
      <video
        ref={videoRef}
        controls
        className="w-full h-auto"
        src={videoSrc}
      >
        Your browser does not support the video element.
      </video>

      {/* Subtitle Overlay */}
      {currentSubtitle && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-full max-w-4xl px-4">
          <div 
            className="backdrop-blur-sm"
            style={{
              backgroundColor: captionOverlay?.styles?.backgroundColor || 'rgba(0, 0, 0, 0.8)',
              padding: captionOverlay?.styles?.padding || '16px',
              borderRadius: captionOverlay?.styles?.borderRadius || '8px',
              textAlign: captionOverlay?.styles?.textAlign || 'center',
            }}
          >
            <p 
              className="font-medium"
              style={{
                fontFamily: captionOverlay?.styles?.fontFamily || 'Inter, sans-serif',
                fontSize: captionOverlay?.styles?.fontSize || '18px',
                fontWeight: captionOverlay?.styles?.fontWeight || 500,
                color: captionOverlay?.styles?.color || '#ffffff',
                textShadow: captionOverlay?.styles?.textShadow || '2px 2px 4px rgba(0, 0, 0, 0.5)',
                lineHeight: captionOverlay?.styles?.lineHeight || 1.2,
                letterSpacing: captionOverlay?.styles?.letterSpacing || '0em',
                wordSpacing: captionOverlay?.styles?.wordSpacing || '0em',
              }}
            >
              {currentSubtitle.text}
            </p>
          </div>
        </div>
      )}

      {/* Progress Indicator */}
      <div className="absolute top-4 right-4 bg-black/80 text-white px-3 py-1 rounded text-sm">
        {Math.round(currentTime / 1000)}s
      </div>
    </div>
  );
}
