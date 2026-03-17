import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFile, unlink, readFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { existsSync } from 'fs';

const execAsync = promisify(exec);

interface RenderRequest {
  videoPath: string;
  subtitleData: Array<{
    start: number;
    end: number;
    text: string;
  }>;
  userId: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: RenderRequest = await request.json();
    const { videoPath, subtitleData, userId } = body;

    if (!videoPath || !subtitleData || !userId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create temporary directory for processing
    const tempDir = join(tmpdir(), `render-${Date.now()}`);
    const inputVideoPath = join(tempDir, 'input.mp4');
    const subtitlePath = join(tempDir, 'subtitles.srt');
    const outputVideoPath = join(tempDir, 'output.mp4');

    try {
      // Create the temporary directory
      await mkdir(tempDir, { recursive: true });
      // Construct the full file path
      const fullVideoPath = join(process.cwd(), 'public', videoPath);
      
      // Check if the video file exists
      if (!existsSync(fullVideoPath)) {
        throw new Error(`Video file not found: ${fullVideoPath}`);
      }
      
      // Copy the video file to temp directory
      const videoBuffer = await readFile(fullVideoPath);
      await writeFile(inputVideoPath, videoBuffer);

      // Create SRT subtitle file
      const srtContent = createSRTContent(subtitleData);
      await writeFile(subtitlePath, srtContent, 'utf8');

      // Render video with subtitles using FFmpeg
      const ffmpegCommand = [
        'ffmpeg',
        '-i', inputVideoPath,
        '-vf', `subtitles=${subtitlePath}:force_style='FontName=Arial,FontSize=24,PrimaryColour=&Hffffff,OutlineColour=&H000000,Outline=2,Bold=1'`,
        '-c:a', 'copy',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '23',
        '-movflags', '+faststart',
        '-y', // Overwrite output file
        outputVideoPath
      ].join(' ');

      console.log('Running FFmpeg command:', ffmpegCommand);
      await execAsync(ffmpegCommand);

      // Read the rendered video
      const renderedVideo = await import('fs').then(fs => fs.promises.readFile(outputVideoPath));

      // Clean up temporary files
      await Promise.all([
        unlink(inputVideoPath).catch(() => {}),
        unlink(subtitlePath).catch(() => {}),
        unlink(outputVideoPath).catch(() => {})
      ]);

      // Return the rendered video
      return new NextResponse(renderedVideo, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': 'attachment; filename="video_with_subtitles.mp4"',
        },
      });

    } catch (error) {
      console.error('Error during video rendering:', error);
      
      // Clean up on error
      try {
        await Promise.all([
          unlink(inputVideoPath).catch(() => {}),
          unlink(subtitlePath).catch(() => {}),
          unlink(outputVideoPath).catch(() => {})
        ]);
      } catch (cleanupError) {
        console.error('Error during cleanup:', cleanupError);
      }

      return NextResponse.json(
        { error: 'Failed to render video with subtitles' },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error('Error in render API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

function createSRTContent(subtitleData: Array<{ start: number; end: number; text: string }>): string {
  return subtitleData.map((subtitle, index) => {
    const startTime = formatSRTTime(subtitle.start);
    const endTime = formatSRTTime(subtitle.end);
    return `${index + 1}\n${startTime} --> ${endTime}\n${subtitle.text}\n`;
  }).join('\n');
}

function formatSRTTime(ms: number): string {
  const totalSeconds = ms / 1000;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const milliseconds = Math.floor((totalSeconds % 1) * 1000);
  
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')},${milliseconds.toString().padStart(3, '0')}`;
}
