// Package storage abstracts object storage: S3-compatible (prod) or a local directory (dev/single VM).
// Uploads always go straight from the browser via a short-lived presigned URL with
// Content-Type and size locked.
package storage

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

var ErrNotFound = errors.New("object not found")

type Presigned struct {
	URL     string            `json:"url"`
	Method  string            `json:"method"`
	Headers map[string]string `json:"headers"`
}

type Storage interface {
	PresignPut(ctx context.Context, key, contentType string, size int64, ttl time.Duration) (*Presigned, error)
	Get(ctx context.Context, key string) (io.ReadCloser, int64, error)
	Put(ctx context.Context, key string, r io.Reader, size int64, contentType string) error
	Delete(ctx context.Context, key string) error
}

// ValidKey allows only our own generated key shapes.
func ValidKey(k string) bool {
	if k == "" || strings.Contains(k, "..") || strings.HasPrefix(k, "/") || len(k) > 200 {
		return false
	}
	for _, c := range k {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '_' || c == '/' || c == '.') {
			return false
		}
	}
	return true
}

// ---------- local ----------

type Local struct {
	Dir     string
	BaseURL string // public API base, e.g. https://ikatan.live
	Secret  []byte
}

func NewLocal(dir, baseURL string, secret []byte) (*Local, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, err
	}
	return &Local{Dir: dir, BaseURL: baseURL, Secret: secret}, nil
}

func (l *Local) sign(key, ct string, size, exp int64) string {
	m := hmac.New(sha256.New, l.Secret)
	fmt.Fprintf(m, "PUT\n%s\n%s\n%d\n%d", key, ct, size, exp)
	return hex.EncodeToString(m.Sum(nil))
}

func (l *Local) PresignPut(_ context.Context, key, ct string, size int64, ttl time.Duration) (*Presigned, error) {
	if !ValidKey(key) {
		return nil, errors.New("invalid key")
	}
	exp := time.Now().Add(ttl).Unix()
	q := url.Values{"k": {key}, "ct": {ct}, "sz": {strconv.FormatInt(size, 10)}, "exp": {strconv.FormatInt(exp, 10)}, "sig": {l.sign(key, ct, size, exp)}}
	return &Presigned{URL: l.BaseURL + "/v1/uploads/local?" + q.Encode(), Method: http.MethodPut, Headers: map[string]string{"Content-Type": ct}}, nil
}

// VerifyPut validates a presigned local upload request and returns key + exact size.
func (l *Local) VerifyPut(r *http.Request) (string, int64, error) {
	q := r.URL.Query()
	key, ct := q.Get("k"), q.Get("ct")
	size, err1 := strconv.ParseInt(q.Get("sz"), 10, 64)
	exp, err2 := strconv.ParseInt(q.Get("exp"), 10, 64)
	if err1 != nil || err2 != nil || !ValidKey(key) {
		return "", 0, errors.New("bad params")
	}
	if time.Now().Unix() > exp {
		return "", 0, errors.New("expired")
	}
	if !hmac.Equal([]byte(l.sign(key, ct, size, exp)), []byte(q.Get("sig"))) {
		return "", 0, errors.New("bad signature")
	}
	if r.Header.Get("Content-Type") != ct {
		return "", 0, errors.New("content-type mismatch")
	}
	if r.ContentLength != size {
		return "", 0, errors.New("size mismatch")
	}
	return key, size, nil
}

func (l *Local) path(key string) string { return filepath.Join(l.Dir, filepath.FromSlash(key)) }

func (l *Local) Get(_ context.Context, key string) (io.ReadCloser, int64, error) {
	if !ValidKey(key) {
		return nil, 0, ErrNotFound
	}
	f, err := os.Open(l.path(key))
	if errors.Is(err, os.ErrNotExist) {
		return nil, 0, ErrNotFound
	}
	if err != nil {
		return nil, 0, err
	}
	st, err := f.Stat()
	if err != nil {
		f.Close()
		return nil, 0, err
	}
	return f, st.Size(), nil
}

func (l *Local) Put(_ context.Context, key string, r io.Reader, size int64, _ string) error {
	if !ValidKey(key) {
		return errors.New("invalid key")
	}
	p := l.path(key)
	if err := os.MkdirAll(filepath.Dir(p), 0o750); err != nil {
		return err
	}
	tmp := p + ".tmp"
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o640)
	if err != nil {
		return err
	}
	n, err := io.Copy(f, io.LimitReader(r, size+1))
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil && size >= 0 && n != size {
		err = fmt.Errorf("size mismatch: got %d want %d", n, size)
	}
	if err != nil {
		os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, p)
}

func (l *Local) Delete(_ context.Context, key string) error {
	if !ValidKey(key) {
		return nil
	}
	err := os.Remove(l.path(key))
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	return err
}

// ---------- S3 / OSS / MinIO ----------

type S3 struct {
	c      *minio.Client // internal endpoint (data ops)
	signer *minio.Client // public endpoint (presign only)
	bucket string
}

func NewS3(endpoint, publicEndpoint, access, secret, bucket string, useSSL bool) (*S3, error) {
	opts := func() *minio.Options {
		return &minio.Options{Creds: credentials.NewStaticV4(access, secret, ""), Secure: useSSL, Region: "us-east-1"}
	}
	c, err := minio.New(endpoint, opts())
	if err != nil {
		return nil, err
	}
	signer := c
	if publicEndpoint != "" {
		po := opts()
		po.Secure = true
		if signer, err = minio.New(publicEndpoint, po); err != nil {
			return nil, err
		}
	}
	return &S3{c: c, signer: signer, bucket: bucket}, nil
}

func (s *S3) PresignPut(ctx context.Context, key, ct string, size int64, ttl time.Duration) (*Presigned, error) {
	h := http.Header{}
	h.Set("Content-Type", ct)
	h.Set("Content-Length", strconv.FormatInt(size, 10))
	u, err := s.signer.PresignHeader(ctx, http.MethodPut, s.bucket, key, ttl, nil, h)
	if err != nil {
		return nil, err
	}
	return &Presigned{URL: u.String(), Method: http.MethodPut, Headers: map[string]string{"Content-Type": ct}}, nil
}

func (s *S3) Get(ctx context.Context, key string) (io.ReadCloser, int64, error) {
	o, err := s.c.GetObject(ctx, s.bucket, key, minio.GetObjectOptions{})
	if err != nil {
		return nil, 0, err
	}
	st, err := o.Stat()
	if err != nil {
		o.Close()
		if minio.ToErrorResponse(err).Code == "NoSuchKey" {
			return nil, 0, ErrNotFound
		}
		return nil, 0, err
	}
	return o, st.Size, nil
}

func (s *S3) Put(ctx context.Context, key string, r io.Reader, size int64, ct string) error {
	_, err := s.c.PutObject(ctx, s.bucket, key, r, size, minio.PutObjectOptions{ContentType: ct})
	return err
}

func (s *S3) Delete(ctx context.Context, key string) error {
	return s.c.RemoveObject(ctx, s.bucket, key, minio.RemoveObjectOptions{})
}
