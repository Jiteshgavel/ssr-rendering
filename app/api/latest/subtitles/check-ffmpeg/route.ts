import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';

/**
 * Check if FFmpeg is installed and available
 */
export async function GET(request: NextRequest) {
  try {
    return new Promise((resolve) => {
      const ffmpeg = spawn('ffmpeg', ['-version'], { shell: true });
      
      let output = '';
      let error = '';

      ffmpeg.stdout.on('data', (data) => {
        output += data.toString();
      });

      ffmpeg.stderr.on('data', (data) => {
        error += data.toString();
      });

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          // FFmpeg is available
          const versionMatch = output.match(/ffmpeg version ([^\s]+)/);
          const version = versionMatch ? versionMatch[1] : 'unknown';
          
          resolve(NextResponse.json({
            success: true,
            installed: true,
            version: version,
            message: 'FFmpeg is installed and available'
          }));
        } else {
          // FFmpeg is not available
          resolve(NextResponse.json({
            success: false,
            installed: false,
            version: null,
            message: 'FFmpeg is not installed or not found in PATH',
            error: error || 'Command failed'
          }));
        }
      });

      ffmpeg.on('error', (err) => {
        resolve(NextResponse.json({
          success: false,
          installed: false,
          version: null,
          message: 'FFmpeg is not installed or not found in PATH',
          error: err.message
        }));
      });

      // Set a timeout
      setTimeout(() => {
        ffmpeg.kill();
        resolve(NextResponse.json({
          success: false,
          installed: false,
          version: null,
          message: 'FFmpeg check timed out',
          error: 'Timeout'
        }));
      }, 5000);
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      installed: false,
      version: null,
      message: 'Error checking FFmpeg installation',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

