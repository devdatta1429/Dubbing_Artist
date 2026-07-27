import subprocess
from pathlib import Path
import json

class FFmpegService:
    @staticmethod
    def extract_audio(video_path: Path, output_audio_path: Path):
        """Extract original audio from the video as WAV."""
        cmd = [
            "ffmpeg", "-y", "-i", str(video_path), 
            "-q:a", "0", "-map", "a", str(output_audio_path)
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return output_audio_path

    @staticmethod
    def get_duration(file_path: Path) -> float:
        """Get the duration of an audio or video file in seconds."""
        cmd = [
            "ffprobe", "-v", "error", "-show_entries",
            "format=duration", "-of",
            "default=noprint_wrappers=1:nokey=1", str(file_path)
        ]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        try:
            return float(result.stdout.strip())
        except ValueError:
            return 0.0

    @staticmethod
    def get_mean_volume(file_path: Path) -> float:
        """Get mean volume in dB using volumedetect."""
        cmd = [
            "ffmpeg", "-i", str(file_path), "-filter:a", "volumedetect",
            "-f", "null", "/dev/null"
        ]
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        for line in res.stderr.splitlines():
            if "mean_volume:" in line:
                try:
                    return float(line.split("mean_volume:")[1].split("dB")[0].strip())
                except ValueError:
                    pass
        return -20.0

    @staticmethod
    def mix_audio(background_path: Path, dialogue_path: Path, output_path: Path):
        """Mix background audio and dialogue audio with sidechain compression and automatic vocal volume matching."""
        # Calculate dynamic gain to match vocals.wav volume exactly
        gain_db = 0.0
        vocals_path = background_path.parent / "vocals.wav"
        if vocals_path.exists():
            voc_vol = FFmpegService.get_mean_volume(vocals_path)
            dial_vol = FFmpegService.get_mean_volume(dialogue_path)
            gain_db = round(voc_vol - dial_vol, 2)
            gain_db = max(min(gain_db, 18.0), -12.0)

        # [0:a] is background, [1:a] is dialogue
        # We match dialogue volume to vocals.wav, duck background during speech, and mix without volume division
        filter_complex = (
            f"[1:a]volume={gain_db}dB,apad[dial_padded];"
            f"[1:a]volume={gain_db}dB[dial_matched];"
            "[0:a][dial_padded]sidechaincompress=threshold=0.03:ratio=4.0:attack=5:release=200[bg_ducked];"
            "[bg_ducked][dial_matched]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[out]"
        )
        
        cmd = [
            "ffmpeg", "-y", 
            "-i", str(background_path), 
            "-i", str(dialogue_path),
            "-filter_complex", filter_complex,
            "-map", "[out]",
            str(output_path)
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return output_path

    @staticmethod
    def render_video(video_path: Path, audio_path: Path, output_path: Path):
        """Combine original video with new mixed audio."""
        cmd = [
            "ffmpeg", "-y",
            "-i", str(video_path),
            "-i", str(audio_path),
            "-c:v", "copy",   # don't re-encode video
            "-c:a", "aac",    # encode audio to aac
            "-map", "0:v:0",  # use video from first input
            "-map", "1:a:0",  # use audio from second input
            "-shortest",      # finish encoding when the shortest input stream ends
            str(output_path)
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return output_path
