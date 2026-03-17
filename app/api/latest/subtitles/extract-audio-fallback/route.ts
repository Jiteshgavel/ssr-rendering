import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

/**
 * Fallback audio extraction endpoint
 * 
 * This endpoint provides a temporary solution when FFmpeg is not available.
 * It creates a placeholder audio file for testing purposes.
 * 
 * NOTE: This is only for development/testing. For production, you need FFmpeg.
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

    // Create temp directory for audio files
    const tempDir = path.join(process.cwd(), 'tmp', 'audio');
    if (!existsSync(tempDir)) {
      await mkdir(tempDir, { recursive: true });
    }

    // Generate unique audio filename
    const audioId = uuidv4();
    const audioFileName = `${audioId}.txt`;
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

    // Create a placeholder audio file with metadata
    // In a real scenario, this would be the extracted audio
    const placeholderContent = `This is a placeholder audio file.
Video Path: ${fullVideoPath}
Audio ID: ${audioId}
Timestamp: ${new Date().toISOString()}
Note: FFmpeg is required for actual audio extraction.`;

    await writeFile(audioPath, placeholderContent);

    console.log('Fallback audio extraction completed (placeholder created)');
    console.log('Video file:', fullVideoPath);
    console.log('Placeholder audio file:', audioPath);

    return NextResponse.json({
      success: true,
      audioId,
      audioPath: `/tmp/audio/${audioFileName}`,
      fullAudioPath: audioPath,
      isPlaceholder: true,
      message: 'Placeholder created. Install FFmpeg for actual audio extraction.',
    });

  } catch (error) {
    console.error('Error in fallback audio extraction:', error);
    return NextResponse.json(
      { 
        error: 'Failed to create placeholder audio file',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

/**
 * Cleanup placeholder audio file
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
      message: 'Placeholder audio file deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting placeholder audio file:', error);
    return NextResponse.json(
      { error: 'Failed to delete placeholder audio file' },
      { status: 500 }
    );
  }
}

