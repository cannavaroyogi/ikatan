// Package app wires shared dependencies for the api and worker binaries.
package app

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/redis/go-redis/v9"

	"ikatan.live/backend/internal/platform/config"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/mail"
	"ikatan.live/backend/internal/platform/storage"
)

type Deps struct {
	Cfg   *config.Config
	DB    *db.DB
	Redis *redis.Client
	Store storage.Storage
	Mail  mail.Sender
}

func Setup(ctx context.Context, migrate bool) (*Deps, error) {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))
	cfg, err := config.Load()
	if err != nil {
		return nil, fmt.Errorf("config: %w", err)
	}
	// Dependencies may come up a little after us (container start order, network policy
	// programming), so retry the initial connection for up to ~60s before failing.
	if err := retry(ctx, "postgres", func() error {
		d, err := db.Open(ctx, cfg.DatabaseURL)
		if err == nil {
			d.Close()
		}
		return err
	}); err != nil {
		return nil, fmt.Errorf("db: %w", err)
	}
	if migrate {
		if err := db.Migrate(cfg.DatabaseURL); err != nil {
			return nil, fmt.Errorf("migrate: %w", err)
		}
	}
	d, err := db.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return nil, fmt.Errorf("db: %w", err)
	}
	if migrate {
		// revision limit for Basic comes from config (BASIC_REVISION_LIMIT)
		if _, err := d.Exec(ctx, `UPDATE packages SET revision_limit=$1 WHERE code='basic'`, cfg.BasicRevisionLimit); err != nil {
			return nil, err
		}
	}
	opt, err := redis.ParseURL(cfg.RedisURL)
	if err != nil {
		return nil, fmt.Errorf("redis url: %w", err)
	}
	rdb := redis.NewClient(opt)
	if err := retry(ctx, "redis", func() error { return rdb.Ping(ctx).Err() }); err != nil {
		return nil, fmt.Errorf("redis: %w", err)
	}
	var st storage.Storage
	switch cfg.StorageDriver {
	case "s3":
		st, err = storage.NewS3(cfg.S3Endpoint, cfg.S3PublicEndpoint, cfg.S3AccessKey, cfg.S3SecretKey, cfg.S3Bucket, cfg.S3UseSSL)
	default:
		st, err = storage.NewLocal(cfg.LocalDir, cfg.BaseURL, cfg.GuestTokenSecret)
	}
	if err != nil {
		return nil, fmt.Errorf("storage: %w", err)
	}
	var m mail.Sender = mail.LogSender{}
	if cfg.SMTPHost != "" {
		m = mail.SMTPSender{Host: cfg.SMTPHost, Port: cfg.SMTPPort, User: cfg.SMTPUser, Pass: cfg.SMTPPass, From: cfg.SMTPFrom}
	}
	return &Deps{Cfg: cfg, DB: d, Redis: rdb, Store: st, Mail: m}, nil
}

func retry(ctx context.Context, name string, fn func() error) error {
	var err error
	wait := 500 * time.Millisecond
	for i := 0; i < 12; i++ {
		if err = fn(); err == nil {
			return nil
		}
		slog.Warn("waiting for dependency", "dep", name, "err", err.Error())
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(wait):
		}
		if wait < 8*time.Second {
			wait *= 2
		}
	}
	return err
}
