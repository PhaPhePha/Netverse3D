package config

import (
	"errors"
	"testing"
)

func mapLookup(env map[string]string) LookupEnvFunc {
	return func(key string) (string, bool) {
		val, ok := env[key]
		return val, ok
	}
}

func TestLoad_DefaultsForDevelopment(t *testing.T) {
	cfg, err := Load(mapLookup(map[string]string{}))
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if cfg.Env != "development" {
		t.Errorf("expected env=development, got %q", cfg.Env)
	}
	if cfg.Port != DefaultPort {
		t.Errorf("expected port=%q, got %q", DefaultPort, cfg.Port)
	}
	if cfg.JwtSecret != DefaultDevJwtSecret {
		t.Errorf("expected fallback dev JWT secret, got %q", cfg.JwtSecret)
	}
	if !cfg.AllowDevMockToken {
		t.Errorf("expected AllowDevMockToken=true in default development mode")
	}
	if cfg.RedisURL != DefaultRedisURL {
		t.Errorf("expected RedisURL=%q, got %q", DefaultRedisURL, cfg.RedisURL)
	}
}

func TestLoad_ProductionRejectsMissingOrDefaultJwtSecret(t *testing.T) {
	_, err := Load(mapLookup(map[string]string{
		"NODE_ENV": "production",
	}))
	if !errors.Is(err, ErrMissingJwtSecret) {
		t.Fatalf("expected ErrMissingJwtSecret, got %v", err)
	}

	_, err = Load(mapLookup(map[string]string{
		"NODE_ENV":   "production",
		"JWT_SECRET": DefaultDevJwtSecret,
	}))
	if !errors.Is(err, ErrInsecureJwtSecret) {
		t.Fatalf("expected ErrInsecureJwtSecret, got %v", err)
	}
}

func TestLoad_ProductionDisablesDevMockEvenIfEnvRequested(t *testing.T) {
	cfg, err := Load(mapLookup(map[string]string{
		"APP_ENV":                 "production",
		"JWT_SECRET":              "prod-strong-random-hs256-secret-key-2026",
		"GAME_SERVICE_PORT":       "4100",
		"GAME_ALLOW_DEV_MOCK_JWT": "true",
		"REDIS_HOST":              "redis",
		"REDIS_PORT":              "6380",
		"CORS_ALLOWED_ORIGINS":    "https://netverse3d.vn, https://app.netverse3d.vn",
	}))
	if err != nil {
		t.Fatalf("expected valid production config, got %v", err)
	}

	if !cfg.IsProduction() {
		t.Errorf("expected IsProduction()=true")
	}
	if cfg.AllowDevMockToken {
		t.Errorf("expected AllowDevMockToken=false in production")
	}
	if cfg.Port != "4100" {
		t.Errorf("expected port=4100, got %q", cfg.Port)
	}
	if cfg.RedisURL != "redis://redis:6380/0" {
		t.Errorf("expected built redis URL, got %q", cfg.RedisURL)
	}
	if len(cfg.AllowedOrigins) != 2 {
		t.Errorf("expected 2 allowed origins, got %v", cfg.AllowedOrigins)
	}
}

func TestLoad_RejectsInvalidPort(t *testing.T) {
	_, err := Load(mapLookup(map[string]string{
		"PORT": "99999",
	}))
	if !errors.Is(err, ErrInvalidPort) {
		t.Fatalf("expected ErrInvalidPort, got %v", err)
	}
}
