FROM python:3.14.2-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    TZ=America/New_York

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libjpeg-dev \
    zlib1g-dev \
    libcairo2 \
    libgdk-pixbuf-2.0-0 \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    shared-mime-info \
    fonts-dejavu-core \
    fonts-liberation \
    fonts-montserrat \
    fonts-open-sans \
    fonts-lato \
    fonts-roboto-unhinted \
    fonts-beteckna \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -g 1000 app && \
    useradd -u 1000 -g app -m -s /bin/bash app

WORKDIR /app

COPY --chown=app:app pyproject.toml ./

RUN pip install --no-cache-dir -e ".[dev]"

COPY --chown=app:app . .

RUN mkdir -p /app/data /app/traefik-dynamic && chown -R app:app /app/data /app/traefik-dynamic

USER app

EXPOSE 8000

CMD ["gunicorn", "--config", "gunicorn.conf.py", "app:create_app()"]
