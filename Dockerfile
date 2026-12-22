FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m bidmate && mkdir /data && chown bidmate /data
COPY . .
USER bidmate
ENV BIDMATE_DB=/data/bidmate.db PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["python","-m","uvicorn","main:app","--host","0.0.0.0","--port","8000","--no-access-log","--log-level","warning"]
