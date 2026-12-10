FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl unzip && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir vosk==0.3.45 psycopg2-binary==2.9.10
RUN curl -fL --retry 3 https://alphacephei.com/vosk/models/vosk-model-small-ru-0.22.zip -o /tmp/model.zip && unzip -q /tmp/model.zip -d /opt && rm /tmp/model.zip
COPY worker.py /app/
CMD ["python", "-u", "/app/worker.py"]
