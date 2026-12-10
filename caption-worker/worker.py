import json
import os
import logging
import subprocess
import time
from contextlib import closing

import psycopg2
from vosk import KaldiRecognizer, Model

logging.basicConfig(level=logging.INFO)
model = Model(os.getenv("VOSK_MODEL_DIR", "/opt/vosk-model-small-ru-0.22"))


def timestamp(seconds):
    minutes, ms = divmod(round(seconds * 1000), 60000)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02}:{minutes:02}:{ms // 1000:02}.{ms % 1000:03}"


def transcribe(asset):
    path = os.path.join(os.getenv("MEDIA_DIRECTORY", "/media"), str(asset))
    formats = ["-protocol_whitelist", "file,pipe", "-format_whitelist", "mov,matroska,webm,ogg"]
    streams = subprocess.check_output(["ffprobe", "-v", "error", *formats, "-select_streams", "a:0",
                                       "-show_entries", "stream=index", "-of", "csv=p=0", path])
    if not streams.strip():
        return ""
    recognizer = KaldiRecognizer(model, 16000)
    recognizer.SetWords(True)
    cues = []

    def append(result):
        words = json.loads(result).get("result", [])
        for pos in range(0, len(words), 8):
            line = words[pos:pos + 8]
            text = " ".join(word["word"] for word in line)
            cues.append(f"{timestamp(line[0]['start'])} --> {timestamp(line[-1]['end'])}\n{text}")

    args = ["ffmpeg", "-nostdin", "-v", "error", *formats, "-i", path, "-map", "0:a:0",
            "-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1"]
    with subprocess.Popen(args, stdout=subprocess.PIPE) as process:
        while block := process.stdout.read(32000):
            if recognizer.AcceptWaveform(block):
                append(recognizer.Result())
        if process.wait():
            raise RuntimeError("Audio decoding failed")
    append(recognizer.FinalResult())
    return "WEBVTT\n\n" + "\n\n".join(cues) + "\n" if cues else ""


def run():
    with closing(psycopg2.connect(host=os.getenv("PGHOST", "db"), dbname=os.getenv("PGDATABASE", "mediary"),
                                  user=os.getenv("PGUSER", "mediary"))) as db:
        db.autocommit = True
        with db.cursor() as cursor:
            cursor.execute("select pg_try_advisory_lock(721534906)")
            if not cursor.fetchone()[0]:
                return
            while True:
                cursor.execute("""select id from asset where not retired and captions_ru is null
                                  and (caption_retry_after is null or caption_retry_after <= now())
                                  order by id limit 1""")
                row = cursor.fetchone()
                if not row:
                    time.sleep(3)
                    continue
                asset = row[0]
                try:
                    text = transcribe(asset)
                except Exception:
                    logging.exception("Failed to transcribe asset %s", asset)
                    cursor.execute("update asset set caption_retry_after=now()+interval '5 minutes' where id=%s", (asset,))
                    continue
                cursor.execute("""update asset set captions_ru=%s, caption_retry_after=null
                                  where id=%s and not retired and captions_ru is null""", (text, asset))
                logging.info("Processed asset %s (%s characters)", asset, len(text))


while True:
    try:
        run()
    except psycopg2.Error:
        logging.exception("Database unavailable")
    time.sleep(5)
