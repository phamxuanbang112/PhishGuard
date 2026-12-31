FROM python:3.12-slim
WORKDIR /code
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home api
COPY . .
RUN mkdir -p /opt/phishguard-feeds && chown api:api /opt/phishguard-feeds
USER api
EXPOSE 8000
CMD ["sh","-c","python -m alembic upgrade head && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log"]
