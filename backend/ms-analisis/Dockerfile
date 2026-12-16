FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY tests ./tests
# Las pruebas unitarias de la rúbrica deben pasar para que la imagen se construya
RUN python -m pytest -q --cov=app --cov-report=term --cov-fail-under=60 tests
RUN useradd --create-home appuser
USER appuser
EXPOSE 8084
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8084"]
