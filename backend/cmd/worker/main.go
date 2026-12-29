package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"ikatan.live/backend/internal/app"
	"ikatan.live/backend/internal/jobs"
	"ikatan.live/backend/internal/platform/queue"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	d, err := app.Setup(ctx, false)
	if err != nil {
		slog.Error("startup failed", "err", err)
		os.Exit(1)
	}
	w := &jobs.Worker{DB: d.DB, Store: d.Store, Queue: queue.New(d.Redis), Mail: d.Mail, RetentionDays: d.Cfg.RetentionDays}
	slog.Info("worker started", "retention_days", d.Cfg.RetentionDays)
	w.Run(ctx, 10*time.Minute)
	d.DB.Close()
}
