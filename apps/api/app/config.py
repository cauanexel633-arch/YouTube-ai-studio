from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../../.env", extra="ignore")
    app_env: str = "development"
    app_secret: str = "dev-only-change-me"
    database_url: str = "sqlite+aiosqlite:///./youtube_ai_studio.db"
    cors_origins: str = "http://localhost:3000"
    openrouter_api_key: str | None = None
    openrouter_model: str = "openai/gpt-4o-mini"
    comfyui_url: str | None = None
    piper_binary: str = "piper"
    piper_model: str | None = None
    godot_binary: str = "godot"
    godot_project_path: str = "../../engines/godot"
    ffmpeg_binary: str = "ffmpeg"
    storage_root: str = "./storage"
    s3_endpoint_url: str | None = None
    s3_bucket: str | None = None
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None
    s3_region: str = "auto"
    google_client_id: str | None = None
    google_client_secret: str | None = None
    google_redirect_uri: str = "http://localhost:8000/api/youtube/oauth/callback"
    youtube_token_encryption_key: str | None = None
    @property
    def origins(self) -> list[str]:
        return [v.strip() for v in self.cors_origins.split(",") if v.strip()]

settings = Settings()
