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
	"ikatan.live/backend/internal/reel"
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
	// Story videos: their own one-at-a-time render loop (never blocks the job queue) and a daily cleanup.
	rr := &reel.Renderer{DB: d.DB, Store: d.Store, Cfg: d.Cfg}
	w.AfterSweep = rr.RemoveOrphans
	go rr.Run(ctx)
	go rr.RunCleanup(ctx)
	w.Run(ctx, 10*time.Minute)
	d.DB.Close()
}
