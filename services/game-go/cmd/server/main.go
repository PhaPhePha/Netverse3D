package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"
)

// Game Service (Go) - Module 1: Nguyễn Hoàng Pha (NT)
// Nhiệm vụ: Authoritative 100-CCU Room State, 15-20Hz Tick Sync, Redis Seat Lock, Room Chat & Reconnect.
func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "4000"
	}

	mux := http.NewServeMux()

	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":      "ok",
			"service":     "game-service-go",
			"owner":       "Nguyen Hoang Pha",
			"maxRoomCCU":  100,
			"serverTime":  time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		// Sprint 2: Nâng cấp kết nối WebSocket (nhooyr.io/websocket hoặc gorilla/websocket) + Verify JWT
		http.Error(w, "WebSocket endpoint ready for upgrade in Sprint 2", http.StatusUpgradeRequired)
	})

	log.Printf("[game-service-go] listening on :%s", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatal(err)
	}
}
