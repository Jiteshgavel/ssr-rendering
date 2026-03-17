import { NextRequest, NextResponse } from 'next/server';
import { AssemblyAI } from 'assemblyai';
import { readFile, unlink } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

// Initialize AssemblyAI client
const client = new AssemblyAI({
  apiKey: '57aeb8be8afb41e382dcb53041acf40f',
});

/**
 * Transcribes audio using AssemblyAI
 * 
 * This API endpoint:
 * 1. Receives an audio file path
 * 2. Uploads audio to AssemblyAI
 * 3. Requests transcription
 * 4. Returns transcription result with subtitles
 */
export async function POST(request: NextRequest) {
  try {
    const { audioPath, userId } = await request.json();
    
    if (!audioPath || !userId) {
      return NextResponse.json(
        { error: 'Audio path and userId are required' },
        { status: 400 }
      );
    }

    // if (!process.env.ASSEMBLYAI_API_KEY) {
    //   return NextResponse.json(
    //     { error: 'AssemblyAI API key not configured' },
    //     { status: 500 }
    //   );
    // }

    // Convert server path to full path
    const fullAudioPath = path.join(process.cwd(), 'public', audioPath);

    console.log('Looking for audio file at:', fullAudioPath);
    console.log('Audio path from request:', audioPath);

    // Check if audio file exists
    if (!existsSync(fullAudioPath)) {
      console.error('Audio file not found at:', fullAudioPath);
      return NextResponse.json(
        { error: 'Audio file not found' },
        { status: 404 }
      );
    }

    // Read the audio file
    const audioBuffer = await readFile(fullAudioPath);

    // Upload audio to AssemblyAI
    const uploadUrl = await client.files.upload(audioBuffer);

    // Request transcription
    const transcript = await client.transcripts.transcribe({
      audio: uploadUrl,
      speaker_labels: true,
      speakers_expected: 2, // Adjust based on your needs
      auto_highlights: true,
      sentiment_analysis: true,
      entity_detection: true,
    });

    // Clean up the temporary audio file
    try {
      if (existsSync(fullAudioPath)) {
        await unlink(fullAudioPath);
      }
    } catch (cleanupError) {
      console.warn('Failed to cleanup audio file:', cleanupError);
    }

    // Generate SRT and VTT formats manually if needed
    const generateSRT = (words: any[]) => {
      if (!words || words.length === 0) return '';
      
      let srt = '';
      let subtitleIndex = 1;
      let currentStart = 0;
      let currentEnd = 0;
      let currentText = '';
      
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        if (!currentText) {
          currentStart = word.start;
        }
        currentEnd = word.end;
        currentText += word.text + ' ';
        
        // Create subtitle every 3-5 seconds or at sentence breaks
        if (word.text.includes('.') || word.text.includes('!') || word.text.includes('?') || 
            (currentEnd - currentStart) > 3000) {
          srt += `${subtitleIndex}\n`;
          srt += `${formatTimeSRT(currentStart)} --> ${formatTimeSRT(currentEnd)}\n`;
          srt += `${currentText.trim()}\n\n`;
          subtitleIndex++;
          currentText = '';
        }
      }
      
      return srt;
    };

    const generateVTT = (words: any[]) => {
      if (!words || words.length === 0) return '';
      
      let vtt = 'WEBVTT\n\n';
      let currentStart = 0;
      let currentEnd = 0;
      let currentText = '';
      
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        if (!currentText) {
          currentStart = word.start;
        }
        currentEnd = word.end;
        currentText += word.text + ' ';
        
        // Create subtitle every 3-5 seconds or at sentence breaks
        if (word.text.includes('.') || word.text.includes('!') || word.text.includes('?') || 
            (currentEnd - currentStart) > 3000) {
          vtt += `${formatTimeVTT(currentStart)} --> ${formatTimeVTT(currentEnd)}\n`;
          vtt += `${currentText.trim()}\n\n`;
          currentText = '';
        }
      }
      
      return vtt;
    };

    const formatTimeSRT = (ms: number) => {
      const hours = Math.floor(ms / 3600000);
      const minutes = Math.floor((ms % 3600000) / 60000);
      const seconds = Math.floor((ms % 60000) / 1000);
      const milliseconds = ms % 1000;
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')},${milliseconds.toString().padStart(3, '0')}`;
    };

    const formatTimeVTT = (ms: number) => {
      const hours = Math.floor(ms / 3600000);
      const minutes = Math.floor((ms % 3600000) / 60000);
      const seconds = Math.floor((ms % 60000) / 1000);
      const milliseconds = ms % 1000;
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(3, '0')}`;
    };

    // Return transcription results
    return NextResponse.json({
      success: true,
      transcriptId: transcript.id,
      text: transcript.text,
      words: transcript.words,
      utterances: transcript.utterances,
      srt: generateSRT(transcript.words || []),
      vtt: generateVTT(transcript.words || []),
      auto_highlights: transcript.auto_highlights,
      sentiment_analysis_results: transcript.sentiment_analysis_results,
      entities: transcript.entities,
      confidence: transcript.confidence,
      audio_duration: transcript.audio_duration,
    });

  } catch (error) {
    console.error('Error transcribing audio:', error);
    
    // Clean up audio file on error
    try {
      const { audioPath } = await request.json();
      if (audioPath) {
        const fullAudioPath = path.join(process.cwd(), 'public', audioPath);
        if (existsSync(fullAudioPath)) {
          await unlink(fullAudioPath);
        }
      }
    } catch (cleanupError) {
      console.warn('Failed to cleanup audio file on error:', cleanupError);
    }

    return NextResponse.json(
      { 
        error: 'Failed to transcribe audio',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

/**
 * Get transcription status (for polling)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const transcriptId = searchParams.get('transcriptId');
    
    if (!transcriptId) {
      return NextResponse.json(
        { error: 'Transcript ID is required' },
        { status: 400 }
      );
    }

    const transcript = await client.transcripts.get(transcriptId);

    return NextResponse.json({
      success: true,
      status: transcript.status,
      text: transcript.text,
      words: transcript.words,
      utterances: transcript.utterances,
      confidence: transcript.confidence,
      audio_duration: transcript.audio_duration,
    });

  } catch (error) {
    console.error('Error getting transcription status:', error);
    return NextResponse.json(
      { error: 'Failed to get transcription status' },
      { status: 500 }
    );
  }
}
