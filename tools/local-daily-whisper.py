#!/usr/bin/env python3
"""Offline daily speech segmentation and transcription. Requires preinstalled faster-whisper and local model."""
import os
import sys
import json
import subprocess
import numpy as np
from faster_whisper import WhisperModel

def main():
    model_path = os.environ["HEBREO_LOCAL_WHISPER_MODEL"]
    if not os.path.isabs(model_path) or not os.path.isdir(model_path):
        raise ValueError("Local model directory required")
    raw = sys.stdin.buffer.read(10 * 1024 * 1024 + 1)
    if not raw or len(raw) > 10 * 1024 * 1024:
        raise ValueError("Invalid audio size")
    decoded = subprocess.run(
        ["ffmpeg", "-v", "error", "-protocol_whitelist", "pipe", "-f", "mp3", "-i", "pipe:0",
         "-t", "901", "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1"],
        input=raw, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60, check=True)
    audio = np.frombuffer(decoded.stdout, dtype="<f4")
    duration = len(audio) / 16000
    if not 0 < duration <= 900 or not np.isfinite(audio).all():
        raise ValueError("Invalid decoded audio")
    # Find speech islands separated by at least 1 second of quiet.
    frame = 320
    active = np.flatnonzero(np.sqrt(np.mean(audio[:len(audio)//frame*frame].reshape(-1,frame)**2,axis=1)) > 0.008)
    groups = np.split(active, np.where(np.diff(active)>50)[0]+1) if len(active) else []
    if len(groups) != 100:
        print(json.dumps({"duration":duration,"complete":False,"segments":[]}))
        return
    model = WhisperModel(model_path,device="cpu",compute_type="int8",local_files_only=True)
    result=[]
    complete=True
    for group in groups:
        start=int(group[0])*frame
        end=min(len(audio),(int(group[-1])+1)*frame)
        clip=audio[max(0,start-1600):min(len(audio),end+1600)].copy()
        segments,info=model.transcribe(clip,beam_size=5,condition_on_previous_text=False,temperature=0, vad_filter=False)
        text=" ".join(s.text.strip() for s in segments).strip()
        language=info.language
        if language not in ("he","es") or info.language_probability < 0.8 or not text:
            complete=False
        result.append({"start":start/16000,"end":end/16000,"language":language,"text":text})
    print(json.dumps({"duration":duration,"complete":complete,"segments":result},ensure_ascii=False))
if __name__=="__main__":
    main()
