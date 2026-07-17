import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "courtroomai.db")

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS debates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS rounds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            debate_id INTEGER NOT NULL,
            round_number INTEGER NOT NULL,
            user_argument TEXT NOT NULL,
            ai_response TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (debate_id) REFERENCES debates(id)
        )
    """)
    conn.commit()
    conn.close()

def save_debate(topic: str) -> int:
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO debates (topic) VALUES (?)", (topic,))
    debate_id = c.lastrowid
    conn.commit()
    conn.close()
    return debate_id

def save_round(debate_id: int, round_number: int, user_argument: str, ai_response: str):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        "INSERT INTO rounds (debate_id, round_number, user_argument, ai_response) VALUES (?, ?, ?, ?)",
        (debate_id, round_number, user_argument, ai_response)
    )
    conn.commit()
    conn.close()

def get_debate_history():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        SELECT d.id, d.topic, d.created_at, COUNT(r.id) as rounds
        FROM debates d
        LEFT JOIN rounds r ON r.debate_id = d.id
        GROUP BY d.id
        ORDER BY d.created_at DESC
        LIMIT 20
    """)
    rows = c.fetchall()
    conn.close()
    return [{"id": r[0], "topic": r[1], "created_at": r[2], "rounds": r[3]} for r in rows]