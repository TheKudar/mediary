FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl unzip libgomp1 && rm -rf /var/lib/apt/lists/*
RUN pip install --timeout 180 --no-cache-dir ctranslate2==4.6.0 sentencepiece==0.2.1 psycopg2-binary==2.9.10
RUN curl -fL --retry 3 https://argos-net.com/v1/translate-ru_en-1_9.argosmodel -o /tmp/model.zip && unzip -q /tmp/model.zip -d /opt/translation && rm /tmp/model.zip
COPY translate.py /app/translate.py
CMD ["python","-u","/app/translate.py"]
