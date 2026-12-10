from pathlib import Path
import ctranslate2
import sentencepiece
import os
import logging
import time
from contextlib import closing


import psycopg2

logging.basicConfig(level=logging.INFO)


def translate(vtt):
    if not vtt:
        return ""
    cues = []
    for block in vtt.strip().split("\n\n")[1:]:
        timing, separator, text = block.partition("\n")
        if separator and " --> " in timing:
            cues.append((timing, text))
    result = []
    for offset in range(0, len(cues), 16):
        batch = cues[offset:offset + 16]
        tokens = [tokenizer.encode(text, out_type=str) for _, text in batch]
        output = translator.translate_batch(tokens, beam_size=3)
        lines = [tokenizer.decode(item.hypotheses[0]) for item in output]
        for (timing, _), line in zip(batch, lines):
            result.append(timing + "\n" + " ".join(line.split()))
    return "WEBVTT\n\n" + "\n\n".join(result) + "\n" if result else ""


def run():
    with closing(psycopg2.connect(host=os.getenv("PGHOST", "db"), dbname=os.getenv("PGDATABASE", "mediary"),
                                  user=os.getenv("PGUSER", "mediary"))) as db:
        db.autocommit = True
        with db.cursor() as cursor:
            cursor.execute("select pg_try_advisory_lock(721534907)")
            if not cursor.fetchone()[0]:
                return
            while True:
                cursor.execute("""select id,captions_ru from asset where not retired and
                    captions_ru is not null and captions_en is null and
                    (translation_retry_after is null or translation_retry_after<=now())
                    order by id limit 1""")
                row = cursor.fetchone()
                if not row:
                    time.sleep(3)
                    continue
                try:
                    result = translate(row[1])
                except Exception:
                    logging.exception("Translation failed for asset %s", row[0])
                    cursor.execute("""update asset set translation_retry_after=now()+interval '1 minute'
                                      where id=%s""", (row[0],))
                    continue
                cursor.execute("""update asset set captions_en=%s, translation_retry_after=null
                                  where id=%s and not retired and captions_ru=%s""", (result, *row))


if __name__ == "__main__":
    model_file = next(Path(os.getenv("TRANSLATION_MODEL_DIR", "/opt/translation")).rglob("model.bin"))
    spm_file = next(Path(os.getenv("TRANSLATION_MODEL_DIR", "/opt/translation")).rglob("sentencepiece.model"))
    translator = ctranslate2.Translator(str(model_file.parent), device="cpu", intra_threads=2)
    tokenizer = sentencepiece.SentencePieceProcessor(model_file=str(spm_file))
    while True:
        try:
            run()
        except psycopg2.Error:
            logging.exception("Database unavailable")
        time.sleep(5)
