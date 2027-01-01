package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/auth"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/config"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/httpapi"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/room"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/ws"
)

// Game Service (Go) - Module 1: Nguyễn Hoàng Pha (NT - 091206012728)
// Nhiệm vụ M2 (KAN-17): Verify JWT HS256, Room Capacity 100 CCU, Nạp Layout JSON mẫu & Authoritative 20Hz Sync.
func main() {
	cfg, err := config.LoadFromEnv()
	if err != nil {
		log.Fatalf("[game-service-go] failed to load configuration: %v", err)
	}

	verifier, err := auth.NewJwtVerifier(
		cfg.JwtSecret,
		auth.WithAllowDevMockToken(cfg.AllowDevMockToken),
	)
	if err != nil {
		log.Fatalf("[game-service-go] failed to initialize JWT verifier: %v", err)
	}

	roomManager, err := room.NewRoomManagerFromPath(cfg.DefaultLayoutPath)
	if err != nil {
		log.Fatalf("[game-service-go] failed to load default cafe layout: %v", err)
	}

	hub := ws.NewHub(roomManager, verifier, ws.HubOptions{
		TickInterval:   time.Second / time.Duration(contracts.ServerTickHz),
		AllowedOrigins: cfg.AllowedOrigins,
	})

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go hub.Run(ctx)

	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           httpapi.NewHandler(roomManager, hub),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		<-ctx.Done()
		log.Printf("[game-service-go] shutting down gracefully...")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if shutdownErr := server.Shutdown(shutdownCtx); shutdownErr != nil {
			log.Printf("[game-service-go] graceful shutdown warning: %v", shutdownErr)
		}
	}()

	log.Printf(
		"[game-service-go] listening on :%s (env=%s, tick=%dHz, maxCCU=%d, devMockJWT=%v, layout=%s)",
		cfg.Port,
		cfg.Env,
		contracts.ServerTickHz,
		contracts.MaxRoomCapacity,
		cfg.AllowDevMockToken,
		roomManager.DefaultLayoutSource(),
	)

	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
