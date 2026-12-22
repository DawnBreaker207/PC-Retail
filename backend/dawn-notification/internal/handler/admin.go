package handler

import (
	"encoding/json"
	"net/http"
	"strconv"

	"dawn-notification/internal/repository"
	"dawn-notification/internal/service"
)

type response struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	Data    any    `json:"data"`
}

type AdminHandler struct {
	notifRepo *repository.NotificationRepo
	svc       *service.NotificationService
}

func NewAdminHandler(repo *repository.NotificationRepo, svc *service.NotificationService) *AdminHandler {
	return &AdminHandler{notifRepo: repo, svc: svc}
}

// RegisterRoutes wires all admin + health endpoints onto mux.
func (h *AdminHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /actuator/health/liveness", h.liveness)
	mux.HandleFunc("GET /actuator/health/readiness", h.readiness)
	mux.Handle("GET /notifications/history", h.adminOnly(http.HandlerFunc(h.history)))
	mux.Handle("POST /notifications/retry", h.adminOnly(http.HandlerFunc(h.retry)))
	mux.Handle("GET /notifications/stats", h.adminOnly(http.HandlerFunc(h.stats)))
}

func (h *AdminHandler) liveness(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "UP"})
}

func (h *AdminHandler) readiness(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "UP"})
}

func (h *AdminHandler) history(w http.ResponseWriter, r *http.Request) {
	recipientID, err := strconv.ParseInt(r.URL.Query().Get("recipientId"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, response{Success: false, Message: "recipientId required"})
		return
	}
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	size, _ := strconv.Atoi(r.URL.Query().Get("size"))
	if size <= 0 {
		size = 20
	}

	records, total, err := h.notifRepo.ListByRecipient(r.Context(), recipientID, page*size, size)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, response{Success: false, Message: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, response{
		Success: true,
		Message: "OK",
		Data: map[string]any{
			"content":       records,
			"totalElements": total,
			"page":          page,
			"size":          size,
		},
	})
}

func (h *AdminHandler) retry(w http.ResponseWriter, r *http.Request) {
	if err := h.svc.RetryFailed(r.Context()); err != nil {
		writeJSON(w, http.StatusInternalServerError, response{Success: false, Message: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, response{Success: true, Message: "OK"})
}

func (h *AdminHandler) stats(w http.ResponseWriter, r *http.Request) {
	total, err := h.notifRepo.CountTotal(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, response{Success: false, Message: err.Error()})
		return
	}
	failed, err := h.notifRepo.CountFailed(r.Context())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, response{Success: false, Message: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, response{
		Success: true,
		Message: "OK",
		Data:    map[string]int64{"total": total, "failed": failed},
	})
}

// adminOnly enforces AGENTS.md Rule 10: identity is derived from the gateway-injected
// X-User-Role header, NOT from a client-supplied header. The gateway strips external
// X-User-* headers and re-injects them from the verified JWT, so it is safe to trust here.
func (h *AdminHandler) adminOnly(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		role := r.Header.Get("X-User-Role")
		if role != "ADMIN" && role != "STAFF" {
			writeJSON(w, http.StatusForbidden, response{Success: false, Message: "forbidden"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
