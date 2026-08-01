import sys
import argparse
from pathlib import Path

# Add project root directory to path to allow absolute imports
root_path = Path(__file__).resolve().parent.parent
sys.path.append(str(root_path))

from pipeline.dubbing_pipeline import DubbingPipeline

def main():
    parser = argparse.ArgumentParser(description="AI Video Dubbing CLI Wrapper")
    parser.add_argument("--video", required=True, help="Absolute path to the input English video file")
    parser.add_argument("--tts", default="elevenlabs", choices=["elevenlabs", "local_clone", "edge-tts"], help="TTS Provider to use")
    parser.add_argument("--project_id", default=None, help="Optional custom project ID for folder management")

    args = parser.parse_args()

    video_path = Path(args.video)
    if not video_path.exists():
        print(f"ERROR: Input video file not found at {video_path}", file=sys.stderr)
        sys.exit(1)

    print(f"Starting dubbing pipeline CLI...")
    print(f"Input Video: {video_path}")
    print(f"TTS Provider: {args.tts}")
    print(f"Project ID: {args.project_id}")

    try:
        pipeline = DubbingPipeline(project_id=args.project_id)
        output_video = pipeline.run_phase_1(video_path, tts_provider=args.tts)
        # Flush stdout to ensure parent process receives the SUCCESS token immediately
        print(f"STATUS_SUCCESS:{output_video}")
        sys.stdout.flush()
    except Exception as e:
        import traceback
        print(f"ERROR: Dubbing pipeline failed: {str(e)}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
        sys.stderr.flush()
        sys.exit(1)

if __name__ == "__main__":
    main()
