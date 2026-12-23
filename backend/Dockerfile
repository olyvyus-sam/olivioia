FROM python:3.11-slim

# Evita criação de arquivos .pyc e força flush imediato de stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    build-essential \
    libpq-dev \
    tesseract-ocr \
    tesseract-ocr-por \
    poppler-utils \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt pytesseract pdf2image Pillow

ARG GIT_COMMIT_SHA=unknown
LABEL org.opencontainers.image.revision="${GIT_COMMIT_SHA}"
ENV GIT_COMMIT_SHA=${GIT_COMMIT_SHA}
COPY . /app/
RUN printf "%s\n" "${GIT_COMMIT_SHA}" > /app/BUILD_GIT_SHA

RUN mkdir -p /app/storage

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
