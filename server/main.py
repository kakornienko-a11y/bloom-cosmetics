from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr
from passlib.context import CryptContext
from jose import jwt, JWTError
import httpx
import json
import sqlite3
import os
from datetime import datetime, timedelta
from typing import Optional

# =========================================================
# НАСТРОЙКИ
# =========================================================
SECRET_KEY = "bloom-secret-key-change-in-production-2026"  # В ПР 4 вынесем в .env
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 часа

CBR_URL = "https://www.cbr-xml-daily.ru/daily_json.js"
DB_PATH = os.path.join(os.path.dirname(__file__), "bloom.db")

# =========================================================
# ИНИЦИАЛИЗАЦИЯ ПРИЛОЖЕНИЯ
# =========================================================
app = FastAPI(title="BLOOM API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)


# =========================================================
# БАЗА ДАННЫХ
# =========================================================
def get_db():
    """Получить подключение к БД."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Создать таблицы при первом запуске."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            products TEXT NOT NULL,
            total REAL NOT NULL,
            address TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)
    conn.commit()
    conn.close()


# Создаём таблицы при старте сервера
init_db()


# =========================================================
# МОДЕЛИ ДАННЫХ (Pydantic)
# =========================================================
class UserRegister(BaseModel):
    email: str
    name: str
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class OrderCreate(BaseModel):
    products: list  # [{"id": 1, "name": "...", "price": 100, "qty": 1}]
    address: str


# =========================================================
# УТИЛИТЫ: ПАРОЛИ И JWT
# =========================================================
def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(user_id: int, email: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": str(user_id),
        "email": email,
        "exp": expire,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Получить текущего пользователя из JWT-токена."""
    if not credentials:
        raise HTTPException(status_code=401, detail="Не авторизован")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub"))
        email = payload.get("email")
        if not user_id or not email:
            raise HTTPException(status_code=401, detail="Неверный токен")
        return {"id": user_id, "email": email}
    except JWTError:
        raise HTTPException(status_code=401, detail="Токен истёк или недействителен")


# =========================================================
# МАРШРУТЫ: КУРСЫ ВАЛЮТ (из ПР 2)
# =========================================================
@app.get("/api/currency")
async def get_currency():
    """Получить актуальные курсы валют ЦБ РФ."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(CBR_URL)
            response.raise_for_status()
            raw_text = response.content.decode("utf-8")
            data = json.loads(raw_text)

        rates = data.get("Valute", {})
        result = {}
        for code in ["EUR", "USD", "GBP"]:
            if code in rates:
                result[code] = {
                    "name": rates[code]["Name"],
                    "value": rates[code]["Value"],
                    "previous": rates[code]["Previous"],
                }
        return {"date": data.get("Date", ""), "rates": result}
    except httpx.HTTPError as e:
        return JSONResponse(
            status_code=502,
            content={"error": "Не удалось получить курсы валют", "detail": str(e)},
        )


@app.get("/api/health")
async def health():
    return {"status": "ok"}


# =========================================================
# МАРШРУТЫ: РЕГИСТРАЦИЯ И ВХОД
# =========================================================
@app.post("/api/auth/register")
async def register(user: UserRegister):
    """Регистрация нового пользователя."""
    conn = get_db()
    cursor = conn.cursor()

    # Проверяем, не занят ли email
    cursor.execute("SELECT id FROM users WHERE email = ?", (user.email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="Email уже зарегистрирован")

    # Создаём пользователя
    password_hash = hash_password(user.password)
    cursor.execute(
        "INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)",
        (user.email, user.name, password_hash),
    )
    conn.commit()
    user_id = cursor.lastrowid
    conn.close()

    # Выдаём токен
    token = create_access_token(user_id, user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user_id, "email": user.email, "name": user.name},
    }


@app.post("/api/auth/login")
async def login(user: UserLogin):
    """Вход в систему."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, email, name, password_hash FROM users WHERE email = ?", (user.email,))
    row = cursor.fetchone()
    conn.close()

    if not row or not verify_password(user.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")

    token = create_access_token(row["id"], row["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": row["id"], "email": row["email"], "name": row["name"]},
    }


@app.get("/api/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Получить данные текущего пользователя."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, email, name, created_at FROM users WHERE id = ?", (current_user["id"],))
    row = cursor.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return dict(row)


# =========================================================
# МАРШРУТЫ: ЗАКАЗЫ
# =========================================================
@app.post("/api/orders")
async def create_order(order: OrderCreate, current_user: dict = Depends(get_current_user)):
    """Создать заказ (только для авторизованных)."""
    total = sum(item.get("price", 0) * item.get("qty", 1) for item in order.products)
    products_json = json.dumps(order.products, ensure_ascii=False)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO orders (user_id, products, total, address) VALUES (?, ?, ?, ?)",
        (current_user["id"], products_json, total, order.address),
    )
    conn.commit()
    order_id = cursor.lastrowid
    conn.close()

    return {
        "id": order_id,
        "total": total,
        "message": "Заказ успешно оформлен",
    }


@app.get("/api/orders")
async def get_orders(current_user: dict = Depends(get_current_user)):
    """Получить все заказы текущего пользователя."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, products, total, address, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC",
        (current_user["id"],),
    )
    rows = cursor.fetchall()
    conn.close()

    orders = []
    for row in rows:
        orders.append({
            "id": row["id"],
            "products": json.loads(row["products"]),
            "total": row["total"],
            "address": row["address"],
            "created_at": row["created_at"],
        })
    return {"orders": orders}