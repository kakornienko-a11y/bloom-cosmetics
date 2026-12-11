# Используем официальный образ Python
FROM python:3.11-slim

# Устанавливаем рабочую директорию
WORKDIR /app

# Копируем зависимости и устанавливаем их
COPY server/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Копируем код сервера
COPY server/ ./server/

# Копируем статические файлы (HTML, CSS, JS)
COPY assets/ ./assets/
COPY index.html ./

# Открываем порт
EXPOSE 8000

# Команда запуска сервера
CMD ["uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8000"]