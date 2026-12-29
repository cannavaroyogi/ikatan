// Package ratelimit implements a Redis token bucket.
package ratelimit

import (
	"context"
	"time"

	"github.com/redis/go-redis/v9"
)

// KEYS[1]=bucket, ARGV: capacity, refill_per_sec, now_ms, cost
var script = redis.NewScript(`
local cap = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local b = redis.call('HMGET', KEYS[1], 't', 'ts')
local tokens = tonumber(b[1])
local ts = tonumber(b[2])
if tokens == nil then tokens = cap; ts = now end
local elapsed = math.max(0, now - ts) / 1000.0
tokens = math.min(cap, tokens + elapsed * rate)
local allowed = 0
if tokens >= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HSET', KEYS[1], 't', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000) + 1000)
return allowed
`)

type Limiter struct{ rdb redis.Scripter }

func New(rdb redis.Scripter) *Limiter { return &Limiter{rdb: rdb} }

// Rule: `Burst` requests, refilled evenly over `Per`.
type Rule struct {
	Burst int
	Per   time.Duration
}

var (
	OTPPerMinute  = Rule{3, time.Minute}
	OTPPerHour    = Rule{10, time.Hour}
	OTPPerDay     = Rule{20, 24 * time.Hour}
	OTPIPPerHour  = Rule{20, time.Hour}
	OTPIPPerDay   = Rule{60, 24 * time.Hour}
	PublicWrite   = Rule{5, time.Minute}
	DashboardUser = Rule{60, time.Minute}
)

// Allow consumes one token for key under rule. Redis errors fail open (logged by caller).
func (l *Limiter) Allow(ctx context.Context, key string, r Rule) (bool, error) {
	rate := float64(r.Burst) / r.Per.Seconds()
	res, err := script.Run(ctx, l.rdb, []string{"rl:" + key}, r.Burst, rate, time.Now().UnixMilli(), 1).Int()
	if err != nil {
		return true, err
	}
	return res == 1, nil
}
