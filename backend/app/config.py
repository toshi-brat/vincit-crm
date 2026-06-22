from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # DB
    database_url: str = "postgresql+psycopg2://crm:changeme@localhost:5432/crm"

    # Auth
    jwt_secret: str = "change-this-to-a-long-random-string"
    jwt_expire_minutes: int = 720
    jwt_algorithm: str = "HS256"

    # CORS (comma-separated)
    cors_origins: str = "http://localhost:5173"

    # Seed admin
    admin_email: str = "admin@example.com"
    admin_password: str = "admin12345"
    admin_name: str = "Admin"

    model_config = SettingsConfigDict(
        env_file="../.env", env_file_encoding="utf-8", extra="ignore"
    )

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
