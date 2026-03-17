"use client";

import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileVideo, CheckCircle, ArrowLeft, Loader2, Download, FileText, Palette, Settings, Video, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { CaptionOverlay, Caption, CaptionWord, OverlayType } from "./editor/version-7.0.0/types";
import { FFmpegStatus } from "./ffmpeg-status";
import { SubtitleOverlay } from "./subtitle-overlay";
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { captionTemplates } from "./editor/version-7.0.0/templates/caption-templates";

interface UploadedFile {
  id: string;
  name: string;
  type: string;
  path: string;
  size: number;
}

interface TranscriptionResult {
  transcriptId: string;
  text: string;
  words: any[];
  utterances: any[];
  srt: string;
  vtt: string;
  auto_highlights: any[];
  sentiment_analysis_results: any[];
  entities: any[];
  confidence: number;
  audio_duration: number;
  audioUrl?: string; // For audio playback
}

type ProcessingStep = 'upload' | 'loading' | 'extracting' | 'transcribing' | 'completed' | 'error' | 'exporting';

export default function AutomaticSubtitles() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processingStep, setProcessingStep] = useState<ProcessingStep>('upload');
  const [transcriptionResult, setTranscriptionResult] = useState<TranscriptionResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [ffmpegLoaded, setFfmpegLoaded] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
  const [styledCaptionOverlay, setStyledCaptionOverlay] = useState<CaptionOverlay | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // Ensure we're on the client side
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Convert AssemblyAI transcription to editor caption format
  const convertToEditorCaptions = (transcriptionResult: TranscriptionResult): CaptionOverlay => {
    const captions: Caption[] = [];
    
    // Convert utterances to captions
    transcriptionResult.utterances?.forEach((utterance) => {
      const words: CaptionWord[] = utterance.words.map((word: any) => ({
        word: word.text,
        startMs: word.start,
        endMs: word.end,
        confidence: word.confidence,
      }));

      captions.push({
        text: utterance.text,
        startMs: utterance.start,
        endMs: utterance.end,
        timestampMs: utterance.start,
        confidence: utterance.confidence,
        words: words,
      });
    });

    // Calculate duration in frames (30 fps)
    const durationMs = transcriptionResult.audio_duration * 1000;
    const durationInFrames = Math.ceil((durationMs / 1000) * 30);

    const captionOverlay: CaptionOverlay = {
      id: Date.now(),
      type: OverlayType.CAPTION,
      left: 0,
      top: 0,
      width: 1920,
      height: 1080,
      from: 0,
      durationInFrames: durationInFrames,
      rotation: 0,
      row: 0, // Captions will be on row 0 (top row)
      isDragging: false,
      captions: captions,
      styles: {
        fontFamily: "Inter",
        fontSize: "40px",
        lineHeight: 1.2,
        textAlign: "center",
        color: "#ffffff",
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        padding: "12px 24px",
        borderRadius: "8px",
        fontWeight: "bold",
        textShadow: "2px 2px 4px rgba(0, 0, 0, 0.5)",
        transition: "all 0.3s ease",
        durationScale: 1,
        displayMode: "multiple",
        opacity: 1,
        zIndex: 200,
        transform: "none",
      },
    };

    return captionOverlay;
  };

  const loadFFmpeg = async () => {
    try {
      setProcessingStep('loading');
      setProgress(10);
      
      // Only create FFmpeg instance on client side
      if (!isClient) {
        throw new Error('FFmpeg can only be loaded in browser environment');
      }
      
      // Create FFmpeg instance only when needed
      if (!ffmpegRef.current) {
        ffmpegRef.current = new FFmpeg();
      }
      
      const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
      const ffmpeg = ffmpegRef.current;
      
      ffmpeg.on('log', ({ message }) => {
        if (messageRef.current) {
          messageRef.current.innerHTML = message;
        }
        console.log('FFmpeg:', message);
      });

      // Load FFmpeg core
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      
      setFfmpegLoaded(true);
      setProgress(25);
      console.log('FFmpeg loaded successfully');
    } catch (error) {
      console.error('Error loading FFmpeg:', error);
      setProcessingStep('error');
      setUploadError('Failed to load FFmpeg. Please try again.');
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    
    // Validate file type
    if (!file.type.startsWith('video/')) {
      setUploadError('Please upload a video file');
      return;
    }

    // Validate file size (max 100MB)
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size > maxSize) {
      setUploadError('File size must be less than 100MB');
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', 'temp-user'); // You can implement proper user authentication later

      const response = await fetch('/api/latest/local-media/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const result = await response.json();
      
      setUploadedFile({
        id: result.id,
        name: result.fileName,
        type: result.type,
        path: result.serverPath,
        size: result.size,
      });

    } catch (error) {
      console.error('Error uploading file:', error);
      setUploadError('Failed to upload file. Please try again.');
    } finally {
      setIsUploading(false);
      // Reset the input value to allow uploading the same file again
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleEditSubtitles = () => {
    if (!transcriptionResult) return;
    
    // Convert transcription to editor format
    const captionOverlay = convertToEditorCaptions(transcriptionResult);
    
    // Store the caption data in sessionStorage for the editor to pick up
    sessionStorage.setItem('autoGeneratedCaptions', JSON.stringify(captionOverlay));
    sessionStorage.setItem('autoGeneratedVideoPath', uploadedFile?.path || '');
    
    console.log('Storing video path for editor:', uploadedFile?.path);
    
    // Navigate to the editor
    router.push('/versions/7.0.0');
  };

  const handleAdvancedEditing = () => {
    if (!transcriptionResult) return;
    
    // Use styled overlay if available, otherwise use default
    const captionOverlay = styledCaptionOverlay || convertToEditorCaptions(transcriptionResult);
    
    // Store the caption data in sessionStorage for the editor to pick up
    sessionStorage.setItem('autoGeneratedCaptions', JSON.stringify(captionOverlay));
    sessionStorage.setItem('autoGeneratedVideoPath', uploadedFile?.path || '');
    
    console.log('Storing video path for editor:', uploadedFile?.path);
    
    // Navigate to the editor
    router.push('/versions/7.0.0');
  };

  const handleStyleCaptions = () => {
    if (!transcriptionResult) return;
    
    // Initialize styled overlay if not already set
    if (!styledCaptionOverlay) {
      setStyledCaptionOverlay(convertToEditorCaptions(transcriptionResult));
    }
    
    setIsStyleModalOpen(true);
  };

  const createASSContent = (utterances: any[]) => {
    const assHeader = `[Script Info]
Title: Generated Subtitles
ScriptType: v4.00+

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,24,&Hffffff,&Hffffff,&H000000,&H000000,1,0,0,0,100,100,0,0,1,2,0,2,10,10,10,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

    const assEvents = utterances.map((utterance) => {
      const startTime = formatASSTime(utterance.start);
      const endTime = formatASSTime(utterance.end);
      return `Dialogue: 0,${startTime},${endTime},Default,,0,0,0,,${utterance.text}`;
    }).join('\n');

    return assHeader + assEvents;
  };

  const formatASSTime = (ms: number) => {
    const totalSeconds = ms / 1000;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = Math.floor(totalSeconds % 60);
    const centiseconds = Math.floor((totalSeconds % 1) * 100);
    
    return `${hours.toString().padStart(1, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${centiseconds.toString().padStart(2, '0')}`;
  };

  const formatSRTTime = (ms: number) => {
    const totalSeconds = ms / 1000;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = Math.floor(totalSeconds % 60);
    const milliseconds = Math.floor((totalSeconds % 1) * 1000);
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')},${milliseconds.toString().padStart(3, '0')}`;
  };

  const handleExportVideo = async () => {
    if (!uploadedFile || !transcriptionResult) return;

    try {
      setIsExporting(true);
      setExportProgress(0);
      setProcessingStep('exporting');

      // Use server-side rendering API
      const response = await fetch('/api/latest/video/render-with-subtitles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videoPath: uploadedFile.path,
          subtitleData: transcriptionResult.utterances || [],
          userId: 'temp-user',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to render video with subtitles');
      }

      setExportProgress(50);

      // Get the rendered video
      const blob = await response.blob();
      setExportProgress(100);

      // Create download link
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${uploadedFile.name.replace(/\.[^/.]+$/, '')}_with_subtitles.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setProcessingStep('completed');
      setIsExporting(false);

    } catch (error) {
      console.error('Error exporting video:', error);
      setProcessingStep('error');
      setUploadError(error instanceof Error ? error.message : 'Failed to export video');
      setIsExporting(false);
    }
  };

  const handleNext = async () => {
    if (!uploadedFile) return;

    try {
      // Load FFmpeg if not already loaded
      if (!ffmpegLoaded) {
        await loadFFmpeg();
      }

      setProcessingStep('extracting');
      setProgress(30);
      setUploadError(null);

      // Step 1: Extract audio from video using browser FFmpeg
      const ffmpeg = ffmpegRef.current;
      if (!ffmpeg) {
        throw new Error('FFmpeg not initialized');
      }
      
      // Convert uploaded file to blob for FFmpeg
      // Fetch the file directly from the server
      console.log('Fetching video from path:', uploadedFile.path);
      const response = await fetch(uploadedFile.path);
      if (!response.ok) {
        throw new Error(`Failed to fetch video file: ${response.status} ${response.statusText}`);
      }
      const videoBlob = await response.blob();
      console.log('Video blob size:', videoBlob.size);
      
      // Convert blob to ArrayBuffer for FFmpeg
      const arrayBuffer = await videoBlob.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      await ffmpeg.writeFile('input.mp4', uint8Array);
      
      // Extract audio
      console.log('Starting audio extraction...');
      await ffmpeg.exec(['-i', 'input.mp4', '-vn', '-acodec', 'libmp3lame', '-ab', '128k', 'output.mp3']);
      console.log('Audio extraction completed');
      
      // Read the extracted audio
      const data = await ffmpeg.readFile('output.mp3');
      
      setProgress(50);

      // Create audio URL for immediate preview
      const audioBlob = new Blob([data as any], { type: 'audio/mp3' });
      const audioUrl = URL.createObjectURL(audioBlob);
      
      // Store the audio URL temporarily for preview
      setTranscriptionResult({
        transcriptId: 'temp-audio',
        text: 'Audio extracted successfully',
        words: [],
        utterances: [],
        srt: '',
        vtt: '',
        auto_highlights: [],
        sentiment_analysis_results: [],
        entities: [],
        confidence: 1.0,
        audio_duration: 0,
        audioUrl: audioUrl
      } as any);

      // Step 2: Upload audio to server for transcription
      const formData = new FormData();
      formData.append('audio', new Blob([data as any], { type: 'audio/mp3' }), 'extracted-audio.mp3');
      formData.append('userId', 'temp-user');

      const uploadResponse = await fetch('/api/latest/subtitles/upload-audio', {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload audio for transcription');
      }

      const uploadResult = await uploadResponse.json();

      // Step 3: Transcribe audio using AssemblyAI
      setProcessingStep('transcribing');
      setProgress(75);

      const transcribeResponse = await fetch('/api/latest/subtitles/transcribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          audioPath: uploadResult.audioPath,
          userId: 'temp-user',
        }),
      });

      if (!transcribeResponse.ok) {
        throw new Error('Failed to transcribe audio');
      }

      const transcribeResult = await transcribeResponse.json();
      
      setProgress(100);
      setProcessingStep('completed');
      
      // Store the transcription result with the existing audio URL
      setTranscriptionResult({
        ...transcribeResult,
        audioUrl: audioUrl
      });

    } catch (error) {
      console.error('Error generating subtitles:', error);
      setProcessingStep('error');
      setUploadError(error instanceof Error ? error.message : 'Failed to generate subtitles');
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStepMessage = () => {
    switch (processingStep) {
      case 'loading':
        return 'Loading...';
      case 'extracting':
        return 'Extracting audio from video...';
      case 'transcribing':
        return 'Generating subtitles with AI...';
      case 'exporting':
        return 'Rendering video with subtitles...';
      case 'completed':
        return 'Subtitles generated successfully!';
      case 'error':
        return 'Error generating subtitles';
      default:
        return '';
    }
  };

  const downloadSubtitles = (format: 'srt' | 'vtt') => {
    if (!transcriptionResult) return;

    const content = format === 'srt' ? transcriptionResult.srt : transcriptionResult.vtt;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${uploadedFile?.name.replace(/\.[^/.]+$/, '')}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Don't render FFmpeg-related content until we're on the client side
  if (!isClient) {
    return (
      <div className="min-h-screen bg-gradient-to-tr from-gray-900 via-gray-900 to-blue-900/30 relative overflow-hidden">
        <div className="relative z-10 container mx-auto px-4 py-8">
          <div className="flex items-center gap-4 mb-8">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-white">Automatic Subtitles</h1>
              <p className="text-gray-300">Loading...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-tr from-gray-900 via-gray-900 to-blue-900/30 relative overflow-hidden">
      {/* Background grid pattern */}
      <div className="w-full h-full absolute flex flex-row justify-between left-0 lg:h-full lg:max-w-7xl lg:px-0 mx-auto px-0 right-0">
        <div className="w-1/3 lg:w-full h-full border-white/5 border-x"></div>
        <div className="hidden lg:block w-full h-full border-white/5 border-x"></div>
        <div className="w-1/3 lg:w-full h-full border-white/5 border-x"></div>
        <div className="hidden lg:block w-full h-full border-white/5 border-x"></div>
        <div className="w-1/3 lg:w-full h-full border-white/5 border-x"></div>
        <div className="hidden lg:block w-full h-full border-white/5 border-x"></div>
      </div>

      <div className="relative z-10 container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleBack}
            className="text-white hover:bg-white/10"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white">Automatic Subtitles</h1>
            <p className="text-gray-300">Upload your video to generate automatic subtitles</p>
          </div>
        </div>

        <div className="max-w-2xl mx-auto">
          {/* <FFmpegStatus /> */}
          {processingStep === 'upload' && !uploadedFile ? (
            <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                  <FileVideo className="w-8 h-8 text-primary" />
                </div>
                <CardTitle className="text-2xl">Upload Your Video</CardTitle>
                <CardDescription>
                  Choose a video file to generate automatic subtitles. We support MP4, MOV, AVI, and other common video formats.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Upload Area */}
                <div
                  onClick={handleUploadClick}
                  className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors"
                >
                  {isUploading ? (
                    <div className="flex flex-col items-center space-y-4">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Uploading your video...</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center space-y-4">
                      <Upload className="w-8 h-8 text-muted-foreground" />
                      <div>
                        <p className="text-lg font-medium">Click to upload video</p>
                        <p className="text-sm text-muted-foreground">
                          or drag and drop your file here
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Maximum file size: 100MB
                      </p>
                    </div>
                  )}
                </div>

                {/* Hidden file input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isUploading}
                />

                {/* Error message */}
                {uploadError && (
                  <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                    {uploadError}
                  </div>
                )}

                {/* Features */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span>Auto-generated captions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span>99+ languages supported</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span>Word-by-word highlighting</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span>1080P output quality</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : processingStep === 'upload' && uploadedFile ? (
            <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <CardTitle className="text-2xl text-green-600 dark:text-green-400">
                  Upload Successful!
                </CardTitle>
                <CardDescription>
                  Your video has been uploaded successfully. Ready to generate subtitles.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* File Info */}
                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <FileVideo className="w-5 h-5 text-primary flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate break-all">{uploadedFile.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatFileSize(uploadedFile.size)} • {uploadedFile.type}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setUploadedFile(null);
                      setUploadError(null);
                      setProcessingStep('upload');
                    }}
                    className="flex-1"
                  >
                    Upload Different Video
                  </Button>
                  <Button
                    onClick={handleNext}
                    className="flex-1 bg-primary hover:bg-primary/90"
                  >
                    Generate Subtitles
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (processingStep === 'loading' || processingStep === 'extracting' || processingStep === 'transcribing' || processingStep === 'exporting') ? (
            <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
                  <Loader2 className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-spin" />
                </div>
                <CardTitle className="text-2xl text-blue-600 dark:text-blue-400">
                  {getStepMessage()}
                </CardTitle>
                <CardDescription>
                  This may take a few minutes depending on your video length.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Progress</span>
                    <span>{processingStep === 'exporting' ? exportProgress : progress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div 
                      className="bg-primary h-2 rounded-full transition-all duration-500"
                      style={{ width: `${processingStep === 'exporting' ? exportProgress : progress}%` }}
                    ></div>
                  </div>
                </div>

                {/* FFmpeg Log Messages */}
                {/* {processingStep === 'loading-ffmpeg' && (
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                    <p className="text-sm text-muted-foreground mb-2">FFmpeg Log:</p>
                    <p ref={messageRef} className="text-xs font-mono text-gray-600 dark:text-gray-400 min-h-[20px]">
                      Loading FFmpeg core...
                    </p>
                  </div>
                )} */}

                {/* Audio Preview */}
                {/* {transcriptionResult && transcriptionResult.audioUrl && (
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                    <p className="text-sm text-muted-foreground mb-3">Extracted Audio Preview:</p>
                    <audio 
                      controls 
                      className="w-full"
                      src={transcriptionResult.audioUrl}
                    >
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                )} */}

                {/* File Info */}
                {uploadedFile && (
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                    <div className="flex items-center gap-3">
                      <FileVideo className="w-5 h-5 text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate break-all">{uploadedFile.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatFileSize(uploadedFile.size)} • {uploadedFile.type}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : processingStep === 'completed' && transcriptionResult ? (
            <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <CardTitle className="text-2xl text-green-600 dark:text-green-400">
                  Subtitles Generated!
                </CardTitle>
                <CardDescription>
                  Your automatic subtitles are ready. Download them in your preferred format.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Transcription Stats */}
                {/* <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                    <p className="text-2xl font-bold text-primary">{Math.round((transcriptionResult.confidence || 0) * 100)}%</p>
                    <p className="text-sm text-muted-foreground">Accuracy</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                    <p className="text-2xl font-bold text-primary">{Math.round(transcriptionResult.audio_duration || 0)}s</p>
                    <p className="text-sm text-muted-foreground">Duration</p>
                  </div>
                </div> */}

                {/* Subtitle Preview */}
                {/* <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground mb-3">Subtitle Preview:</p>
                  <div className="max-h-40 overflow-y-auto space-y-2">
                    {transcriptionResult.utterances?.map((utterance: any, index: number) => (
                      <div key={index} className="text-sm border-l-2 border-primary pl-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs bg-primary text-white px-2 py-1 rounded">
                            Speaker {utterance.speaker}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {Math.round(utterance.start / 1000)}s - {Math.round(utterance.end / 1000)}s
                          </span>
                        </div>
                        <p className="text-gray-700 dark:text-gray-300">{utterance.text}</p>
                      </div>
                    ))}
                  </div>
                </div> */}

                {/* Video Player with Subtitles */}
                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground mb-3">Video with Subtitles:</p>
                  <SubtitleOverlay
                    videoSrc={uploadedFile?.path || ''}
                    utterances={transcriptionResult.utterances || []}
                    audioUrl={transcriptionResult.audioUrl}
                    captionOverlay={styledCaptionOverlay || convertToEditorCaptions(transcriptionResult)}
                  />
                </div>

                {/* Audio Player */}
                {/* <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground mb-3">Extracted Audio:</p>
                  <audio 
                    controls 
                    className="w-full"
                    src={transcriptionResult.audioUrl}
                  >
                    Your browser does not support the audio element.
                  </audio>
                </div> */}

                {/* Download Buttons */}
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={() => downloadSubtitles('srt')}
                      className="flex-1"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download SRT
                    </Button>
                    <Button
                      onClick={() => downloadSubtitles('vtt')}
                      className="flex-1 bg-primary hover:bg-primary/90"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download VTT
                    </Button>
                  </div>
                  
                  {/* <Button
                    onClick={handleExportVideo}
                    disabled={isExporting}
                    className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
                  >
                    {isExporting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Rendering Video with Subtitles... ({exportProgress}%)
                      </>
                    ) : (
                      <>
                        <Video className="w-4 h-4 mr-2" />
                        Export Video with Subtitles
                      </>
                    )}
                  </Button> */}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setUploadedFile(null);
                      setTranscriptionResult(null);
                      setStyledCaptionOverlay(null);
                      setProcessingStep('upload');
                      setProgress(0);
                    }}
                    className="col-span-2"
                  >
                    Start Over
                  </Button>
                  
                  <Dialog open={isStyleModalOpen} onOpenChange={setIsStyleModalOpen}>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        onClick={handleStyleCaptions}
                        className="flex-1"
                      >
                        <Palette className="w-4 h-4 mr-2" />
                        Style Captions
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Style Your Captions</DialogTitle>
                        <DialogDescription>
                          Customize the appearance of your captions. Changes will be applied to the video preview.
                        </DialogDescription>
                      </DialogHeader>
                      {styledCaptionOverlay && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 mb-4">
                            <Sparkles className="w-5 h-5 text-primary" />
                            <h3 className="text-lg font-semibold">Caption Templates</h3>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {Object.entries(captionTemplates).map(([key, template]) => (
                              <Card 
                                key={key}
                                className={`cursor-pointer transition-all duration-200 hover:shadow-md ${
                                  JSON.stringify(styledCaptionOverlay.styles) === JSON.stringify({
                                    ...styledCaptionOverlay.styles,
                                    ...template.styles,
                                  }) 
                                    ? 'ring-2 ring-primary bg-primary/5' 
                                    : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                                }`}
                                onClick={() => {
                                  // Preserve critical timing properties when applying template styles
                                  const currentStyles = styledCaptionOverlay.styles;
                                  setStyledCaptionOverlay({
                                    ...styledCaptionOverlay,
                                    styles: {
                                      ...currentStyles,
                                      ...template.styles,
                                      // Explicitly preserve timing-critical properties
                                      durationScale: currentStyles?.durationScale ?? 1,
                                      displayMode: currentStyles?.displayMode ?? "multiple",
                                      opacity: currentStyles?.opacity ?? 1,
                                      zIndex: currentStyles?.zIndex ?? 200,
                                      transform: currentStyles?.transform ?? "none",
                                    },
                                  });
                                }}
                              >
                                <CardHeader className="pb-3">
                                  <div className="flex items-center justify-between">
                                    <CardTitle className="text-base">{template.name}</CardTitle>
                                    {template.isPro && (
                                      <span className="text-xs bg-gradient-to-r from-purple-500 to-pink-500 text-white px-2 py-1 rounded-full">
                                        Pro
                                      </span>
                                    )}
                                  </div>
                                  <CardDescription className="text-sm">
                                    {template.preview}
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-0">
                                  <div 
                                    className="text-center p-4 rounded-lg"
                                    style={{
                                      fontFamily: template.styles.fontFamily,
                                      fontSize: '1.2rem',
                                      fontWeight: template.styles.fontWeight,
                                      color: template.styles.color,
                                      textShadow: template.styles.textShadow,
                                      backgroundColor: template.styles.backgroundColor,
                                      padding: template.styles.padding,
                                      borderRadius: template.styles.borderRadius,
                                    }}
                                  >
                                    Sample Caption Text
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>
                  
                  <Button
                    onClick={handleAdvancedEditing}
                    className="flex-1 bg-primary hover:bg-primary/90"
                  >
                    <Settings className="w-4 h-4 mr-2" />
                    Advanced Editing
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : processingStep === 'error' ? (
            <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                  <FileVideo className="w-8 h-8 text-red-600 dark:text-red-400" />
                </div>
                <CardTitle className="text-2xl text-red-600 dark:text-red-400">
                  Generation Failed
                </CardTitle>
                <CardDescription>
                  There was an error generating your subtitles. Please try again.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Error Message */}
                {uploadError && (
                  <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                    {uploadError}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setUploadedFile(null);
                      setTranscriptionResult(null);
                      setProcessingStep('upload');
                      setProgress(0);
                      setUploadError(null);
                    }}
                    className="flex-1"
                  >
                    Start Over
                  </Button>
                  <Button
                    onClick={handleNext}
                    className="flex-1 bg-primary hover:bg-primary/90"
                  >
                    Try Again
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
