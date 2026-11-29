import os
from dotenv import load_dotenv

load_dotenv()


PROVIDER_BASE_URLS = {
    "openai": None,
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai/",
    "groq": "https://api.groq.com/openai/v1",
    "openrouter": "https://openrouter.ai/api/v1",
    "ollama": "http://localhost:11434/v1",
}

PROVIDER_DEFAULT_MODELS = {
    "openai": "gpt-4o-mini",
    "gemini": "gemini-3.8-flash",
    "groq": "llama-3.3-70b-versatile",
    "openrouter": "openrouter/free",
    "ollama": "llama3.2",
}


class Config:
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "gemini").lower()
    AI_BASE_URL: str = os.getenv("AI_BASE_URL", "")
    OPENAI_API_KEY: str = os.getenv("AI_API_KEY") or os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("AI_MODEL") or os.getenv(
        "OPENAI_MODEL", PROVIDER_DEFAULT_MODELS.get(os.getenv("AI_PROVIDER", "gemini").lower(), "gemini-3.8-flash")
    )
    PORT: int = int(os.getenv("PORT", "5000"))
    DATABASE_PATH: str = os.getenv("DATABASE_PATH", os.path.join(os.path.dirname(__file__), "data", "papertrail.db"))
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001",
        ).split(",")
        if origin.strip()
    ]
    FUZZY_EXACT_THRESHOLD: float = float(os.getenv("FUZZY_EXACT_THRESHOLD", "95"))
    FUZZY_MATCH_THRESHOLD: float = float(os.getenv("FUZZY_MATCH_THRESHOLD", "78"))
    MAX_UPLOAD_MB: int = int(os.getenv("MAX_UPLOAD_MB", "30"))
