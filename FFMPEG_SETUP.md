# FFmpeg Installation Guide

The audio extraction feature requires FFmpeg to be installed on your system. Here's how to install it:

## Windows Installation

### Option 1: Using Chocolatey (Recommended)
```bash
# Install Chocolatey first (if not installed)
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install FFmpeg
choco install ffmpeg
```

### Option 2: Manual Installation
1. Download FFmpeg from: https://ffmpeg.org/download.html#build-windows
2. Extract the files to a folder (e.g., `C:\ffmpeg`)
3. Add the `bin` folder to your system PATH:
   - Open System Properties → Environment Variables
   - Add `C:\ffmpeg\bin` to your PATH
4. Restart your command prompt/terminal

### Option 3: Using Scoop
```bash
# Install Scoop first (if not installed)
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
irm get.scoop.sh | iex

# Install FFmpeg
scoop install ffmpeg
```

## macOS Installation

### Using Homebrew (Recommended)
```bash
brew install ffmpeg
```

### Using MacPorts
```bash
sudo port install ffmpeg
```

## Linux Installation

### Ubuntu/Debian
```bash
sudo apt update
sudo apt install ffmpeg
```

### CentOS/RHEL/Fedora
```bash
sudo yum install ffmpeg
# or for newer versions
sudo dnf install ffmpeg
```

### Arch Linux
```bash
sudo pacman -S ffmpeg
```

## Verify Installation

After installation, verify FFmpeg is working:

```bash
ffmpeg -version
```

You should see FFmpeg version information.

## Troubleshooting

### Windows PATH Issues
- Make sure FFmpeg is in your system PATH
- Restart your terminal/IDE after installation
- Try running `ffmpeg` from any directory

### Permission Issues (Linux/macOS)
- Make sure you have permission to execute FFmpeg
- Try running with `sudo` if needed during installation

### Node.js Integration
- Restart your Node.js server after installing FFmpeg
- FFmpeg will be called directly via command line

## Alternative: Using Docker (Advanced)

If you have Docker installed, you can run FFmpeg in a container:

```bash
docker run -v $(pwd):/workspace jrottenberg/ffmpeg -i /workspace/input.mp4 -vn -acodec libmp3lame /workspace/output.mp3
```

## Testing the Integration

After installing FFmpeg, test the audio extraction by:

1. Restarting your development server
2. Uploading a small video file
3. Checking the server logs for FFmpeg output

If you see "FFmpeg process started" in your logs, the integration is working correctly.

