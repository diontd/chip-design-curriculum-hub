FROM python:3.12-slim

WORKDIR /app
COPY start-hub.py ./
COPY app ./app
COPY curricula ./curricula

RUN mkdir -p /app/data

ENV HUB_HOST=0.0.0.0
ENV HUB_PORT=8765
ENV HUB_DB_PATH=/app/data/hub.db
ENV TRUST_PROXY=1

EXPOSE 8765

CMD ["python", "start-hub.py", "--no-browser"]
