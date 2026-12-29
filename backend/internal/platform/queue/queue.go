// Package queue is a minimal reliable Redis list queue (LMOVE to a processing list).
package queue

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/redis/go-redis/v9"
)

const (
	pendingKey    = "q:jobs"
	processingKey = "q:jobs:processing"
)

const (
	TypeProcessMedia = "media.process"
	TypeSendEmail    = "email.send"
)

type Job struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
	Attempt int             `json:"attempt"`
}

type Queue struct{ rdb *redis.Client }

func New(rdb *redis.Client) *Queue { return &Queue{rdb: rdb} }

func (q *Queue) Enqueue(ctx context.Context, typ string, payload any) error {
	p, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	b, _ := json.Marshal(Job{Type: typ, Payload: p})
	return q.rdb.LPush(ctx, pendingKey, b).Err()
}

// Next blocks up to timeout for a job. Call Ack when done.
func (q *Queue) Next(ctx context.Context, timeout time.Duration) (*Job, string, error) {
	raw, err := q.rdb.BLMove(ctx, pendingKey, processingKey, "RIGHT", "LEFT", timeout).Result()
	if errors.Is(err, redis.Nil) {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", err
	}
	var j Job
	if err := json.Unmarshal([]byte(raw), &j); err != nil {
		_ = q.rdb.LRem(ctx, processingKey, 1, raw).Err()
		return nil, "", err
	}
	return &j, raw, nil
}

func (q *Queue) Ack(ctx context.Context, raw string) error {
	return q.rdb.LRem(ctx, processingKey, 1, raw).Err()
}

// Retry re-enqueues a failed job (max 3 attempts) and acks the original.
func (q *Queue) Retry(ctx context.Context, j *Job, raw string) error {
	if j.Attempt < 3 {
		j.Attempt++
		b, _ := json.Marshal(j)
		if err := q.rdb.LPush(ctx, pendingKey, b).Err(); err != nil {
			return err
		}
	}
	return q.Ack(ctx, raw)
}

// RequeueStale moves jobs left in processing (e.g. after a crash) back to pending.
func (q *Queue) RequeueStale(ctx context.Context) error {
	for {
		_, err := q.rdb.LMove(ctx, processingKey, pendingKey, "RIGHT", "LEFT").Result()
		if errors.Is(err, redis.Nil) {
			return nil
		}
		if err != nil {
			return err
		}
	}
}
