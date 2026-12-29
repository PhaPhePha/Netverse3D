package config

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

const (
	DefaultPort          = "4000"
	DefaultDevJwtSecret  = "change-me-in-local-env-netverse3d-hs256-secret-key"
	DefaultRedisURL      = "redis://localhost:6379/0"
	DefaultRelativeLayout = "../../packages/contracts/layout/default-cafe-layout.json"
)

var (
	ErrMissingJwtSecret  = errors.New("CONFIG_ERROR: JWT_SECRET is required")
	ErrInsecureJwtSecret = errors.New("CONFIG_ERROR: default dev JWT_SECRET is forbidden in production")
	ErrInvalidPort       = errors.New("CONFIG_ERROR: invalid HTTP port")
)

// ServerConfig gom toàn bộ cấu hình runtime cho Game Service (Go) - Module 1.
type ServerConfig struct {
	Env               string
	Port              string
	JwtSecret         string
	AllowDevMockToken bool
	DefaultLayoutPath string
	RedisURL          string
	AllowedOrigins    []string
}

// LookupEnvFunc cho phép truyền hàm đọc biến môi trường giả lập khi chạy Unit Test.
type LookupEnvFunc func(key string) (string, bool)

// LoadFromEnv nạp cấu hình từ biến môi trường hệ thống (os.LookupEnv).
func LoadFromEnv() (*ServerConfig, error) {
	return Load(os.LookupEnv)
}

// Load đọc và kiểm tra tính hợp lệ của cấu hình Game Service.
func Load(lookup LookupEnvFunc) (*ServerConfig, error) {
	env := strings.ToLower(strings.TrimSpace(firstNonEmpty(lookup, "APP_ENV", "NODE_ENV")))
	if env == "" {
		env = "development"
	}

	port := strings.TrimSpace(firstNonEmpty(lookup, "PORT", "GAME_SERVICE_PORT"))
	if port == "" {
		port = DefaultPort
	}
	portNum, err := strconv.Atoi(port)
	if err != nil || portNum < 1 || portNum > 65535 {
		return nil, fmt.Errorf("%w: %q", ErrInvalidPort, port)
	}

	jwtSecret := strings.TrimSpace(firstNonEmpty(lookup, "JWT_SECRET"))
	if jwtSecret == "" {
		if env == "production" {
			return nil, ErrMissingJwtSecret
		}
		jwtSecret = DefaultDevJwtSecret
	}
	if env == "production" && jwtSecret == DefaultDevJwtSecret {
		return nil, ErrInsecureJwtSecret
	}

	allowDevMock := false
	if rawMock, ok := lookup("GAME_ALLOW_DEV_MOCK_JWT"); ok && strings.TrimSpace(rawMock) != "" {
		allowDevMock = parseBool(rawMock) && env != "production"
	} else if env == "development" {
		// Hỗ trợ DevRoleSwitcher trên Frontend khi chạy local dev chưa bật đủ cụm Auth DB
		allowDevMock = true
	}

	layoutPath := strings.TrimSpace(firstNonEmpty(lookup, "GAME_DEFAULT_LAYOUT_PATH"))
	if layoutPath == "" {
		layoutPath = filepath.Clean(DefaultRelativeLayout)
	}

	redisURL := strings.TrimSpace(firstNonEmpty(lookup, "REDIS_URL"))
	if redisURL == "" {
		redisHost := strings.TrimSpace(firstNonEmpty(lookup, "REDIS_HOST"))
		redisPort := strings.TrimSpace(firstNonEmpty(lookup, "REDIS_PORT"))
		if redisHost != "" {
			if redisPort == "" {
				redisPort = "6379"
			}
			redisURL = fmt.Sprintf("redis://%s:%s/0", redisHost, redisPort)
		} else {
			redisURL = DefaultRedisURL
		}
	}

	allowedOrigins := parseCSV(firstNonEmpty(lookup, "CORS_ALLOWED_ORIGINS"))
	if len(allowedOrigins) == 0 {
		allowedOrigins = []string{
			"http://localhost:5173",
			"http://127.0.0.1:5173",
			"http://localhost:8080",
		}
	}

	return &ServerConfig{
		Env:               env,
		Port:              port,
		JwtSecret:         jwtSecret,
		AllowDevMockToken: allowDevMock,
		DefaultLayoutPath: layoutPath,
		RedisURL:          redisURL,
		AllowedOrigins:    allowedOrigins,
	}, nil
}

func (c *ServerConfig) IsProduction() bool {
	return c.Env == "production"
}

func firstNonEmpty(lookup LookupEnvFunc, keys ...string) string {
	for _, k := range keys {
		if val, ok := lookup(k); ok && strings.TrimSpace(val) != "" {
			return val
		}
	}
	return ""
}

func parseBool(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "true", "yes", "on":
		return true
	default:
		return false
	}
}

func parseCSV(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		trimmed := strings.TrimSpace(p)
		if trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}
