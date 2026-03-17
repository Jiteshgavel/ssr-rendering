import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

/**
 * Upload audio file for transcription
 * 
 * This API endpoint:
 * 1. Receives an audio file from the browser FFmpeg extraction
 * 2. Saves it to the server
 * 3. Returns the audio file path for transcription
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File;
    const userId = formData.get('userId') as string;
    
    if (!audioFile || !userId) {
      return NextResponse.json(
        { error: 'Audio file and userId are required' },
        { status: 400 }
      );
    }

    // Create temp directory for audio files in public directory
    const tempDir = path.join(process.cwd(), 'public', 'tmp', 'audio');
    if (!existsSync(tempDir)) {
      await mkdir(tempDir, { recursive: true });
    }

    // Generate unique audio filename
    const audioId = uuidv4();
    const audioFileName = `${audioId}.mp3`;
    const audioPath = path.join(tempDir, audioFileName);

    // Convert File to Buffer and save
    const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
    await writeFile(audioPath, audioBuffer);

    console.log('Audio file saved to:', audioPath);
    console.log('Audio file size:', audioBuffer.length, 'bytes');

    return NextResponse.json({
      success: true,
      audioId,
      audioPath: `/tmp/audio/${audioFileName}`,
      fullAudioPath: audioPath,
    });

  } catch (error) {
    console.error('Error uploading audio:', error);
    return NextResponse.json(
      { error: 'Failed to upload audio file' },
      { status: 500 }
    );
  }
}
