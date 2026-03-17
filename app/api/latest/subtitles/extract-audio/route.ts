import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { spawn } from 'child_process';

/**
 * Check if FFmpeg is installed and available
 */
async function checkFFmpeg(): Promise<boolean> {
  return new Promise((resolve) => {
    const ffmpegCheck = spawn('ffmpeg', ['-version'], { shell: true });
    
    ffmpegCheck.on('close', (code) => {
      resolve(code === 0);
    });

    ffmpegCheck.on('error', () => {
      resolve(false);
    });

    // Set a timeout
    setTimeout(() => {
      ffmpegCheck.kill();
      resolve(false);
    }, 3000);
  });
}

/**
 * Extracts audio from a video file
 * 
 * This API endpoint:
 * 1. Receives a video file path
 * 2. Extracts audio using ffmpeg
 * 3. Returns the audio file path
 */
export async function POST(request: NextRequest) {
  try {
    const { videoPath, userId } = await request.json();
    
    if (!videoPath || !userId) {
      return NextResponse.json(
        { error: 'Video path and userId are required' },
        { status: 400 }
      );
    }

    // Check if FFmpeg is available first
    const ffmpegAvailable = await checkFFmpeg();
    if (!ffmpegAvailable) {
      return NextResponse.json(
        { 
          error: 'FFmpeg is not installed or not available. Please install FFmpeg to extract audio from videos.',
          ffmpegRequired: true,
          installationGuide: 'See FFMPEG_SETUP.md for installation instructions'
        },
        { status: 500 }
      );
    }

    // Create temp directory for audio files
    const tempDir = path.join(process.cwd(), 'tmp', 'audio');
    if (!existsSync(tempDir)) {
      await mkdir(tempDir, { recursive: true });
    }

    // Generate unique audio filename
    const audioId = uuidv4();
    const audioFileName = `${audioId}.mp3`;
    const audioPath = path.join(tempDir, audioFileName);

    // Convert server path to full path
    const fullVideoPath = path.join(process.cwd(), 'public', videoPath);

    // Check if video file exists
    if (!existsSync(fullVideoPath)) {
      return NextResponse.json(
        { error: 'Video file not found' },
        { status: 404 }
      );
    }

    // Extract audio using ffmpeg directly
    await new Promise<void>((resolve, reject) => {
      const ffmpegArgs = [
        '-i', fullVideoPath,
        '-vn', // no video
        '-acodec', 'libmp3lame',
        '-ab', '128k',
        '-y', // overwrite output file
        audioPath
      ];

      console.log('FFmpeg command:', `ffmpeg ${ffmpegArgs.join(' ')}`);
      
      const ffmpegProcess = spawn('ffmpeg', ffmpegArgs, { shell: true });
      
      ffmpegProcess.on('close', (code) => {
        if (code === 0) {
          console.log('Audio extraction completed successfully');
          resolve();
        } else {
          console.error('FFmpeg process exited with code:', code);
          reject(new Error(`Audio extraction failed with exit code: ${code}`));
        }
      });

      ffmpegProcess.on('error', (err) => {
        console.error('FFmpeg error:', err);
        
        // Provide more specific error messages
        if (err.message.includes('ffmpeg')) {
          reject(new Error('FFmpeg is not installed or not found in PATH. Please install FFmpeg.'));
        } else if (err.message.includes('No such file')) {
          reject(new Error('Video file not found or corrupted.'));
        } else if (err.message.includes('Invalid data')) {
          reject(new Error('Invalid or unsupported video format.'));
        } else {
          reject(new Error(`Audio extraction failed: ${err.message}`));
        }
      });

      // Handle stderr for progress information
      ffmpegProcess.stderr?.on('data', (data) => {
        const output = data.toString();
        // Look for progress information in stderr
        const timeMatch = output.match(/time=(\d+:\d+:\d+\.\d+)/);
        if (timeMatch) {
          console.log('Processing:', timeMatch[1]);
        }
      });
    });

    return NextResponse.json({
      success: true,
      audioId,
      audioPath: `/tmp/audio/${audioFileName}`,
      fullAudioPath: audioPath,
    });

  } catch (error) {
    console.error('Error extracting audio:', error);
    return NextResponse.json(
      { error: 'Failed to extract audio from video' },
      { status: 500 }
    );
  }
}

/**
 * Cleanup extracted audio file
 */
export async function DELETE(request: NextRequest) {
  try {
    const { audioPath } = await request.json();
    
    if (!audioPath) {
      return NextResponse.json(
        { error: 'Audio path is required' },
        { status: 400 }
      );
    }

    const fullAudioPath = path.join(process.cwd(), 'public', audioPath);
    
    if (existsSync(fullAudioPath)) {
      await unlink(fullAudioPath);
    }

    return NextResponse.json({
      success: true,
      message: 'Audio file deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting audio file:', error);
    return NextResponse.json(
      { error: 'Failed to delete audio file' },
      { status: 500 }
    );
  }
}
