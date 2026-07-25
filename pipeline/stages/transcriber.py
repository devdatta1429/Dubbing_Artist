# pyrefly: ignore [missing-import]
from faster_whisper import WhisperModel
from pathlib import Path
import json

class Transcriber:
    def __init__(self, model_size="base"):
        self.model = WhisperModel(model_size, device="cpu", compute_type="int8")

    def transcribe(self, audio_path: Path, output_json_path: Path):
        """
        Transcribes the audio with Whisper, performs semantic segment merging,
        assigns single speaker SPEAKER_00, and saves to nested JSON.
        """
        print("Transcribing audio with Whisper...")
        segments, info = self.model.transcribe(
            str(audio_path), 
            word_timestamps=False, 
            vad_filter=True, 
            vad_parameters=dict(min_silence_duration_ms=500)
        )
        
        raw_segments = list(segments)
        merged_segments = []
        
        if raw_segments:
            curr_start = raw_segments[0].start
            curr_end = raw_segments[0].end
            curr_text = raw_segments[0].text.strip()
            
            for i in range(1, len(raw_segments)):
                next_seg = raw_segments[i]
                silence = next_seg.start - curr_end
                duration = curr_end - curr_start
                ends_with_punc = curr_text.endswith(('.', '!', '?'))
                
                # Semantic merge rules: close if sentence ends, silence > 0.5s, or duration > 8.0s
                if ends_with_punc or silence > 0.5 or duration > 8.0:
                    merged_segments.append({
                        "start": curr_start,
                        "end": curr_end,
                        "text": curr_text
                    })
                    curr_start = next_seg.start
                    curr_end = next_seg.end
                    curr_text = next_seg.text.strip()
                else:
                    curr_end = next_seg.end
                    curr_text += " " + next_seg.text.strip()
            
            # Finalize the last accumulated segment
            merged_segments.append({
                "start": curr_start,
                "end": curr_end,
                "text": curr_text
            })
        
        result = []
        segment_id = 1
        for seg in merged_segments:
            result.append({
                "segment_id": segment_id,
                "start": seg["start"],
                "end": seg["end"],
                "duration": seg["end"] - seg["start"],
                "source_text": seg["text"],
                "translated_text": "",
                "speaker": {
                    "id": "SPEAKER_00"
                },
                "voice_reference": "", # Filled by ReferenceExtractor
                "tts": {
                    "provider": "pending",
                    "language": "hi",
                    "audio": "",
                    "duration": None
                },
                "status": "pending"
            })
            segment_id += 1
            
        output_json_path.parent.mkdir(parents=True, exist_ok=True)
        with open(output_json_path, 'w', encoding='utf-8') as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
            
        print(f"Transcribed and merged into {len(result)} semantic segments.")
        return result
