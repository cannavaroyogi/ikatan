package invitation

import (
	"encoding/json"
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

// Content is the editable invitation payload stored as JSONB (drafts + versions).
type Content struct {
	Bride         Person      `json:"bride"`
	Groom         Person      `json:"groom"`
	Opening       string      `json:"opening"`
	Quote         string      `json:"quote"`
	Events        []Event     `json:"events"`
	CoverPhoto    string      `json:"cover_photo"`
	BridePhoto    string      `json:"bride_photo"`
	GroomPhoto    string      `json:"groom_photo"`
	CouplePhoto   string      `json:"couple_photo"`
	EventBgPhoto  string      `json:"event_bg_photo"`
	ClosingPhoto  string      `json:"closing_photo"`
	Gallery       []string    `json:"gallery"`
	Music         Music       `json:"music"`
	Story         []StoryItem `json:"story"`
	GiftsEnabled  bool        `json:"gifts_enabled"`
	GiftsConsent  bool        `json:"gifts_consent"`
	Gifts         []Gift      `json:"gifts"`
	RSVPEnabled   bool        `json:"rsvp_enabled"`
	WishesEnabled bool        `json:"wishes_enabled"`
	// BrideStyle: illustrated themes draw the bride with a veil (default) or a hijab.
	BrideStyle string `json:"bride_style,omitempty"`
	// Motion Story themes: which animals live in the scenes ("" = cat) and which opening shots play, in order
	// (empty = the default sequence).
	StoryPet    string   `json:"story_pet,omitempty"`
	StoryScenes []string `json:"story_scenes,omitempty"`
	// "Desain Sendiri" templates: the customer's own video or HTML design. MediaID is what the owner picked; Src and
	// Poster are display paths, rewritten by the server from the media row at publish (never trusted from the client).
	Custom *CustomDesign `json:"custom,omitempty"`
}

type CustomDesign struct {
	MediaID string `json:"media_id"`
	Src     string `json:"src,omitempty"`
	Poster  string `json:"poster,omitempty"`
}

var (
	customSrcRe    = regexp.MustCompile(`^/media/([0-9a-f-]{36}\.mp4|site/[0-9a-f-]{36}/(pub|[0-9]+\.[0-9a-f]{64})/index\.html)$`)
	customPosterRe = regexp.MustCompile(`^/media/[0-9a-f-]{36}_p\.jpg$`)
)

// StoryShots are the opening shots a Motion Story invitation can play (see web/components/invitation/story/reel.tsx).
var StoryShots = map[string]bool{"langit": true, "taman": true, "rumah": true}

type Person struct {
	Nickname  string `json:"nickname"`
	FullName  string `json:"full_name"`
	Parents   string `json:"parents"`
	Instagram string `json:"instagram"`
}

type Event struct {
	Title    string `json:"title"`
	Date     string `json:"date"`  // YYYY-MM-DD
	Start    string `json:"start"` // HH:MM
	End      string `json:"end"`   // HH:MM or ""
	Timezone string `json:"timezone"`
	Venue    string `json:"venue"`
	Address  string `json:"address"`
	MapsURL  string `json:"maps_url"`
}

type Music struct {
	Path  string `json:"path"`
	Title string `json:"title"`
}

type StoryItem struct {
	Date  string `json:"date"`
	Title string `json:"title"`
	Text  string `json:"text"`
	Photo string `json:"photo"`
}

type Gift struct {
	Bank   string `json:"bank"`
	Number string `json:"number"`
	Holder string `json:"holder"`
}

var (
	mediaPhotoRe = regexp.MustCompile(`^/media/[0-9a-f-]{36}\.jpg$`)
	mediaMusicRe = regexp.MustCompile(`^/media/[0-9a-f-]{36}\.(mp3|m4a)$`)
	// MusicLibrary: built-in tracks served by the web app from /music. Real recordings
	// (public domain / CC0 / CC BY, see web/public/music/CREDITS.txt) plus the older
	// in-house synthesised tracks (tools/music), kept so existing invitations still play.
	MusicLibrary = map[string]string{
		"/music/salut-damour.mp3":    "Salut d'Amour — Elgar",
		"/music/romanze-mozart.mp3":  "Romanze — Mozart",
		"/music/jesu-joy.mp3":        "Jesu, Joy of Man's Desiring — Bach",
		"/music/clair-de-lune.mp3":   "Clair de Lune — Debussy",
		"/music/nocturne-chopin.mp3": "Nocturne Op. 9 No. 2 — Chopin",
		"/music/wedding-march.mp3":   "Wedding March — Mendelssohn",
		"/music/senja-berdua.mp3":    "Senja Berdua",
		"/music/kanon-d.mp3":         "Kanon in D (Pachelbel)",
		"/music/janji-suci.mp3":      "Janji Suci",
	}
	DefaultMusic = "/music/salut-damour.mp3"
	timeRe       = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)
	igRe         = regexp.MustCompile(`^[A-Za-z0-9._]{1,30}$`)
	accountRe    = regexp.MustCompile(`^[0-9 .\-]{4,40}$`)
	mapsIDRe     = regexp.MustCompile(`^/[A-Za-z0-9_-]{4,}$`)
)

// ValidMapsURL allows only Google Maps links (https).
func ValidMapsURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	switch host {
	case "maps.app.goo.gl":
		// Needs the share id: a bare https://maps.app.goo.gl/ opens Firebase's
		// "Invalid Dynamic Link" page. Legacy goo.gl/maps links are no longer accepted
		// (Google shut the goo.gl shortener down).
		return mapsIDRe.MatchString(strings.TrimRight(u.Path, "/"))
	case "google.com", "www.google.com", "maps.google.com", "www.google.co.id", "google.co.id":
		if host != "maps.google.com" && !strings.HasPrefix(u.Path, "/maps") {
			return false
		}
		return len(strings.TrimRight(u.Path, "/")) > len("/maps") || u.RawQuery != ""
	}
	return false
}

type fieldErrs map[string]string

func (f fieldErrs) max(key, v string, n int) {
	if utf8.RuneCountInString(v) > n {
		f[key] = fmt.Sprintf("Maksimal %d karakter", n)
	}
}

func (f fieldErrs) noControl(key, v string) {
	for _, r := range v {
		if r < 0x20 && r != '\n' {
			f[key] = "Mengandung karakter tidak valid"
			return
		}
	}
}

// Validate checks lengths/formats. strict=true additionally requires fields needed to publish.
func (c *Content) Validate(strict bool) map[string]string {
	f := fieldErrs{}
	for _, p := range []struct {
		k string
		v *Person
	}{{"bride", &c.Bride}, {"groom", &c.Groom}} {
		f.max(p.k+".nickname", p.v.Nickname, 60)
		f.max(p.k+".full_name", p.v.FullName, 60)
		f.max(p.k+".parents", p.v.Parents, 120)
		f.noControl(p.k+".nickname", p.v.Nickname)
		f.noControl(p.k+".full_name", p.v.FullName)
		if p.v.Instagram != "" && !igRe.MatchString(strings.TrimPrefix(p.v.Instagram, "@")) {
			f[p.k+".instagram"] = "Username Instagram tidak valid"
		}
		if strict && strings.TrimSpace(p.v.Nickname) == "" {
			f[p.k+".nickname"] = "Wajib diisi"
		}
	}
	f.max("opening", c.Opening, 500)
	f.max("quote", c.Quote, 300)

	if len(c.Events) > 4 {
		f["events"] = "Maksimal 4 acara"
	}
	if strict && len(c.Events) == 0 {
		f["events"] = "Tambahkan minimal 1 acara"
	}
	for i, e := range c.Events {
		k := fmt.Sprintf("events.%d.", i)
		f.max(k+"title", e.Title, 60)
		f.max(k+"venue", e.Venue, 120)
		f.max(k+"address", e.Address, 200)
		if e.Date != "" {
			if _, err := time.Parse("2006-01-02", e.Date); err != nil {
				f[k+"date"] = "Format tanggal tidak valid"
			}
		} else if strict {
			f[k+"date"] = "Wajib diisi"
		}
		if e.Start != "" && !timeRe.MatchString(e.Start) {
			f[k+"start"] = "Format jam HH:MM"
		}
		if e.End != "" && !timeRe.MatchString(e.End) {
			f[k+"end"] = "Format jam HH:MM"
		}
		switch e.Timezone {
		case "", "WIB", "WITA", "WIT":
		default:
			f[k+"timezone"] = "Pilih WIB, WITA, atau WIT"
		}
		if e.MapsURL != "" && (len(e.MapsURL) > 500 || !ValidMapsURL(e.MapsURL)) {
			f[k+"maps_url"] = "Tempel tautan lengkap dari Google Maps → Bagikan (maps.app.goo.gl/… atau google.com/maps/…)"
		}
		if strict && strings.TrimSpace(e.Title) == "" {
			f[k+"title"] = "Wajib diisi"
		}
	}
	for _, ph := range []struct{ k, v string }{
		{"cover_photo", c.CoverPhoto}, {"bride_photo", c.BridePhoto}, {"groom_photo", c.GroomPhoto},
		{"couple_photo", c.CouplePhoto}, {"event_bg_photo", c.EventBgPhoto}, {"closing_photo", c.ClosingPhoto},
	} {
		if ph.v != "" && !mediaPhotoRe.MatchString(ph.v) {
			f[ph.k] = "Foto tidak valid"
		}
	}
	if c.Custom != nil {
		if _, err := uuid.Parse(c.Custom.MediaID); err != nil {
			f["custom"] = "Pilih file desain yang sudah diunggah"
		}
		if c.Custom.Src != "" && !customSrcRe.MatchString(c.Custom.Src) {
			f["custom"] = "File desain tidak valid"
		}
		if c.Custom.Poster != "" && !customPosterRe.MatchString(c.Custom.Poster) {
			f["custom"] = "File desain tidak valid"
		}
	}
	if len(c.Gallery) > 12 {
		f["gallery"] = "Maksimal 12 foto"
	}
	for i, g := range c.Gallery {
		if !mediaPhotoRe.MatchString(g) {
			f[fmt.Sprintf("gallery.%d", i)] = "Foto tidak valid"
		}
	}
	if _, builtIn := MusicLibrary[c.Music.Path]; c.Music.Path != "" && !builtIn && !mediaMusicRe.MatchString(c.Music.Path) {
		f["music.path"] = "Musik tidak valid"
	}
	f.max("music.title", c.Music.Title, 80)
	if len(c.Story) > 6 {
		f["story"] = "Maksimal 6 cerita"
	}
	for i, s := range c.Story {
		k := fmt.Sprintf("story.%d.", i)
		f.max(k+"date", s.Date, 40)
		f.max(k+"title", s.Title, 60)
		f.max(k+"text", s.Text, 500)
		if s.Photo != "" && !mediaPhotoRe.MatchString(s.Photo) {
			f[k+"photo"] = "Foto tidak valid"
		}
	}
	if len(c.Gifts) > 3 {
		f["gifts"] = "Maksimal 3 rekening"
	}
	for i, g := range c.Gifts {
		k := fmt.Sprintf("gifts.%d.", i)
		f.max(k+"bank", g.Bank, 40)
		f.max(k+"holder", g.Holder, 60)
		if g.Number != "" && !accountRe.MatchString(g.Number) {
			f[k+"number"] = "Nomor rekening/e-wallet hanya angka"
		}
	}
	if strict && c.GiftsEnabled && len(c.Gifts) > 0 && !c.GiftsConsent {
		f["gifts_consent"] = "Centang persetujuan menampilkan nomor rekening secara publik"
	}
	switch c.BrideStyle {
	case "", "veil", "hijab":
	default:
		f["bride_style"] = "Pilih veil atau hijab"
	}
	switch c.StoryPet {
	case "", "cat", "dog", "rabbit", "none":
	default:
		f["story_pet"] = "Pilihan hewan tidak valid"
	}
	if len(c.StoryScenes) > len(StoryShots) {
		f["story_scenes"] = "Terlalu banyak adegan"
	} else {
		seen := map[string]bool{}
		for _, k := range c.StoryScenes {
			if !StoryShots[k] || seen[k] {
				f["story_scenes"] = "Daftar adegan tidak valid"
				break
			}
			seen[k] = true
		}
	}
	if len(f) == 0 {
		return nil
	}
	return f
}

// PrimaryDate returns the earliest event date (used for event_date / expiry).
func (c *Content) PrimaryDate() *time.Time {
	var best *time.Time
	for _, e := range c.Events {
		t, err := time.Parse("2006-01-02", e.Date)
		if err != nil {
			continue
		}
		if best == nil || t.Before(*best) {
			tt := t
			best = &tt
		}
	}
	return best
}

func DecodeContent(b []byte) (*Content, error) {
	var c Content
	if err := json.Unmarshal(b, &c); err != nil {
		return nil, err
	}
	return &c, nil
}

// DefaultContent seeds a new draft so the preview looks complete immediately.
func DefaultContent(bride, groom string) Content {
	date := time.Now().AddDate(0, 3, 0).Format("2006-01-02")
	return Content{
		Bride:   Person{Nickname: bride, FullName: bride, Parents: ""},
		Groom:   Person{Nickname: groom, FullName: groom, Parents: ""},
		Opening: "Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:",
		Events: []Event{
			{Title: "Akad nikah", Date: date, Start: "08:00", End: "10:00", Timezone: "WIB", Venue: "", Address: ""},
			{Title: "Resepsi", Date: date, Start: "11:00", End: "14:00", Timezone: "WIB", Venue: "", Address: ""},
		},
		Music:         Music{Path: DefaultMusic, Title: MusicLibrary[DefaultMusic]},
		Gallery:       []string{},
		Story:         []StoryItem{},
		Gifts:         []Gift{},
		RSVPEnabled:   true,
		WishesEnabled: true,
	}
}
