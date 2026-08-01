import argparse
import json
import sys
import os
import warnings
from pathlib import Path

# Suppress PyTorch torch.load FutureWarnings from Coqui TTS
warnings.filterwarnings("ignore", category=FutureWarning)

def main():
    parser = argparse.ArgumentParser(description="XTTS Worker for AudioDub (Supports Single or Batch Manifest)")
    parser.add_argument("--manifest", help="Path to JSON manifest file for batch synthesis")
    parser.add_argument("--text", help="Text to synthesize (single mode)")
    parser.add_argument("--reference", help="Path to reference audio file (single mode)")
    parser.add_argument("--output", help="Path to output audio file (single mode)")
    parser.add_argument("--language", default="hi", help="Language code")
    
    args = parser.parse_args()
    
    try:
        # pyrefly: ignore [missing-import]
        from TTS.api import TTS
    except ImportError:
        print("ERROR: TTS library not found. Are you running this in the .venv-xtts environment?")
        sys.exit(1)
        
    print(f"XTTS Worker: Loading model for language '{args.language}'...")
    tts = TTS(
        model_name="tts_models/multilingual/multi-dataset/xtts_v2",
        progress_bar=False,
        gpu=False
    )
    
    if args.manifest:
        if not os.path.exists(args.manifest):
            print(f"ERROR: Manifest file not found: {args.manifest}")
            sys.exit(1)
            
        with open(args.manifest, "r", encoding="utf-8") as f:
            tasks = json.load(f)
            
        print(f"XTTS Worker: Processing {len(tasks)} segments in batch mode...")
        for i, task in enumerate(tasks, 1):
            text = task["text"]
            ref = task["reference"]
            out_path = task["output"]
            lang = task.get("language", args.language)
            
            print(f"XTTS Worker [{i}/{len(tasks)}]: Synthesizing -> {out_path}")
            Path(out_path).parent.mkdir(parents=True, exist_ok=True)
            tts.tts_to_file(
                text=text,
                speaker_wav=ref,
                language=lang,
                file_path=out_path
            )
        print("XTTS Worker: Batch processing completed successfully.")
        
    elif args.text and args.reference and args.output:
        print(f"XTTS Worker: Generating single audio...")
        Path(args.output).parent.mkdir(parents=True, exist_ok=True)
        tts.tts_to_file(
            text=args.text,
            speaker_wav=args.reference,
            language=args.language,
            file_path=args.output
        )
        print(f"XTTS Worker: Success. Saved to {args.output}")
    else:
        print("ERROR: Must specify either --manifest OR (--text, --reference, --output)")
        sys.exit(1)

if __name__ == "__main__":
    main()
