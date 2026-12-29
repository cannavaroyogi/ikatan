// devstack runs PostgreSQL (embedded) and Redis (miniredis) locally for development
// on machines without Docker. Not for production.
package main

import (
	"fmt"
	"log"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"

	"github.com/alicebob/miniredis/v2"
	embeddedpostgres "github.com/fergusstrange/embedded-postgres"
)

func main() {
	dir := os.Getenv("DEVSTACK_DIR")
	if dir == "" {
		dir = "./data/devstack"
	}
	abs, _ := filepath.Abs(dir)
	pg := embeddedpostgres.NewDatabase(embeddedpostgres.DefaultConfig().
		Version(embeddedpostgres.V16).Port(55432).Database("ikatan").Username("ikatan").Password("ikatan").
		RuntimePath(filepath.Join(abs, "runtime")).DataPath(filepath.Join(abs, "pgdata")).
		BinariesPath(filepath.Join(abs, "bin")).CachePath(filepath.Join(abs, "cache")))
	if err := pg.Start(); err != nil {
		log.Fatalf("postgres: %v", err)
	}
	defer pg.Stop()

	mr := miniredis.NewMiniRedis()
	if err := mr.StartAddr("127.0.0.1:56379"); err != nil {
		log.Fatalf("redis: %v", err)
	}
	defer mr.Close()

	fmt.Println("DATABASE_URL=postgres://ikatan:ikatan@127.0.0.1:55432/ikatan?sslmode=disable")
	fmt.Println("REDIS_URL=redis://127.0.0.1:56379/0")
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig
}
