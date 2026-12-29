package auth

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/golang-jwt/jwt/v5"
)

const DefaultAvatarID = "avatar_cyber_01"

var (
	ErrMissingToken  = errors.New("UNAUTHORIZED: missing JWT access token")
	ErrExpiredToken  = errors.New("UNAUTHORIZED: access token has expired")
	ErrInvalidToken  = errors.New("UNAUTHORIZED: invalid token signature or format")
	ErrInvalidClaims = errors.New("UNAUTHORIZED: missing or invalid JWT claims")
)

var validRoles = map[string]struct{}{
	"PLAYER": {},
	"OWNER":  {},
	"ADMIN":  {},
}

type tokenPayload struct {
	Username string `json:"username"`
	Role     string `json:"role"`
	AvatarID string `json:"avatarId,omitempty"`
	jwt.RegisteredClaims
}

// JwtVerifier xác minh chữ ký JWT HS256 dùng chung JWT_SECRET với Business Service (Module 4).
type JwtVerifier struct {
	secret            []byte
	allowDevMockToken bool
	nowFunc           func() time.Time
}

type VerifierOption func(*JwtVerifier)

// WithAllowDevMockToken bật hỗ trợ token giả lập từ DevRoleSwitcher (chỉ dùng cho môi trường dev).
func WithAllowDevMockToken(allow bool) VerifierOption {
	return func(v *JwtVerifier) {
		v.allowDevMockToken = allow
	}
}

// WithClock ghi đè đồng hồ hệ thống phục vụ kiểm thử đơn vị (expired/iat).
func WithClock(nowFunc func() time.Time) VerifierOption {
	return func(v *JwtVerifier) {
		if nowFunc != nil {
			v.nowFunc = nowFunc
		}
	}
}

func NewJwtVerifier(secret string, opts ...VerifierOption) (*JwtVerifier, error) {
	trimmed := strings.TrimSpace(secret)
	if trimmed == "" {
		return nil, errors.New("auth: JWT secret must not be empty")
	}
	v := &JwtVerifier{
		secret:  []byte(trimmed),
		nowFunc: time.Now,
	}
	for _, opt := range opts {
		opt(v)
	}
	return v, nil
}

// AuthenticateRequest trích xuất và xác minh JWT từ kết nối HTTP/WebSocket handshake.
// Hỗ trợ cả query `?token=<JWT>` (Browser WebSocket) và header `Authorization: Bearer <JWT>` (Bot/k6).
func (v *JwtVerifier) AuthenticateRequest(r *http.Request) (*contracts.JwtClaims, error) {
	rawToken, err := ExtractTokenFromRequest(r)
	if err != nil {
		return nil, err
	}
	return v.VerifyToken(rawToken)
}

// ExtractTokenFromRequest lấy chuỗi token từ query parameter `token` hoặc header `Authorization`.
func ExtractTokenFromRequest(r *http.Request) (string, error) {
	if r == nil {
		return "", ErrMissingToken
	}

	if r.URL != nil {
		if queryToken := strings.TrimSpace(r.URL.Query().Get("token")); queryToken != "" {
			return queryToken, nil
		}
	}

	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if authHeader == "" {
		return "", ErrMissingToken
	}

	parts := strings.Fields(authHeader)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || strings.TrimSpace(parts[1]) == "" {
		return "", ErrInvalidToken
	}
	return strings.TrimSpace(parts[1]), nil
}

// VerifyToken giải mã, kiểm tra chữ ký HS256, thời hạn exp và cấu trúc JwtClaims chuẩn của Netverse3D.
func (v *JwtVerifier) VerifyToken(tokenString string) (*contracts.JwtClaims, error) {
	trimmed := strings.TrimSpace(tokenString)
	if trimmed == "" {
		return nil, ErrMissingToken
	}

	if v.allowDevMockToken {
		if mockClaims, ok := parseDevMockToken(trimmed, v.nowFunc()); ok {
			return mockClaims, nil
		}
	}

	var payload tokenPayload
	parsed, err := jwt.ParseWithClaims(
		trimmed,
		&payload,
		func(token *jwt.Token) (any, error) {
			if token.Method.Alg() != jwt.SigningMethodHS256.Alg() {
				return nil, fmt.Errorf("unexpected signing method: %s", token.Method.Alg())
			}
			return v.secret, nil
		},
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithExpirationRequired(),
		jwt.WithTimeFunc(v.nowFunc),
	)
	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return nil, ErrExpiredToken
		}
		return nil, fmt.Errorf("%w: %v", ErrInvalidToken, err)
	}
	if parsed == nil || !parsed.Valid {
		return nil, ErrInvalidToken
	}

	sub := strings.TrimSpace(payload.Subject)
	username := strings.TrimSpace(payload.Username)
	role := strings.ToUpper(strings.TrimSpace(payload.Role))
	if sub == "" || username == "" || !IsValidRole(role) {
		return nil, ErrInvalidClaims
	}
	if payload.ExpiresAt == nil {
		return nil, ErrInvalidClaims
	}

	avatarID := strings.TrimSpace(payload.AvatarID)
	if avatarID == "" {
		avatarID = DefaultAvatarID
	}

	var issuedAt int64
	if payload.IssuedAt != nil {
		issuedAt = payload.IssuedAt.Unix()
	}

	return &contracts.JwtClaims{
		Sub:      sub,
		Username: username,
		Role:     role,
		AvatarID: avatarID,
		Iat:      issuedAt,
		Exp:      payload.ExpiresAt.Unix(),
	}, nil
}

// SignAccessToken ký phát hành JWT HS256 phục vụ kiểm thử tích hợp và Go Bot Load Test.
func SignAccessToken(secret string, claims contracts.JwtClaims, ttl time.Duration, now time.Time) (string, error) {
	if strings.TrimSpace(secret) == "" {
		return "", errors.New("auth: secret must not be empty")
	}
	sub := strings.TrimSpace(claims.Sub)
	username := strings.TrimSpace(claims.Username)
	role := strings.ToUpper(strings.TrimSpace(claims.Role))
	if sub == "" || username == "" || !IsValidRole(role) {
		return "", ErrInvalidClaims
	}
	avatarID := strings.TrimSpace(claims.AvatarID)
	if avatarID == "" {
		avatarID = DefaultAvatarID
	}

	iat := now
	exp := now.Add(ttl)
	payload := tokenPayload{
		Username: username,
		Role:     role,
		AvatarID: avatarID,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   sub,
			IssuedAt:  jwt.NewNumericDate(iat),
			ExpiresAt: jwt.NewNumericDate(exp),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, payload)
	return token.SignedString([]byte(strings.TrimSpace(secret)))
}

func IsValidRole(role string) bool {
	_, ok := validRoles[role]
	return ok
}

// parseDevMockToken khớp với chuỗi `dev-mock-jwt-<role>` từ useAuthStore.ts trên web-client,
// đồng thời hỗ trợ hậu tố `:tab2` để mở nhiều tab trình duyệt test đồng bộ nhiều người ở local.
func parseDevMockToken(raw string, now time.Time) (*contracts.JwtClaims, bool) {
	const prefix = "dev-mock-jwt-"
	if !strings.HasPrefix(raw, prefix) {
		return nil, false
	}

	rest := strings.TrimPrefix(raw, prefix)
	rolePart := rest
	suffix := ""
	if idx := strings.IndexByte(rest, ':'); idx >= 0 {
		rolePart = rest[:idx]
		suffix = strings.TrimSpace(rest[idx+1:])
	}

	var base contracts.JwtClaims
	switch strings.ToLower(strings.TrimSpace(rolePart)) {
	case "player":
		base = contracts.JwtClaims{
			Sub:      "dev-player-001",
			Username: "phucan",
			Role:     "PLAYER",
			AvatarID: "avatar_cyber_01",
		}
	case "owner":
		base = contracts.JwtClaims{
			Sub:      "dev-owner-001",
			Username: "owner01",
			Role:     "OWNER",
			AvatarID: "avatar_owner_06",
		}
	case "admin":
		base = contracts.JwtClaims{
			Sub:      "dev-admin-001",
			Username: "quochuy",
			Role:     "ADMIN",
			AvatarID: "avatar_cyber_01",
		}
	default:
		return nil, false
	}

	if suffix != "" {
		base.Sub = fmt.Sprintf("%s-%s", base.Sub, suffix)
		base.Username = fmt.Sprintf("%s_%s", base.Username, suffix)
	}
	base.Iat = now.Unix()
	base.Exp = now.Add(time.Hour).Unix()
	return &base, true
}
