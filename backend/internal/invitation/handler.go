package invitation

import (
	"bytes"
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
)

type Handler struct {
	svc *Service
	db  *db.DB
}

func NewHandler(s *Service, d *db.DB) *Handler { return &Handler{svc: s, db: d} }

// ParseID parses the {id} URL param; malformed IDs behave like missing ones.
func ParseID(r *http.Request, name string) (uuid.UUID, error) {
	id, err := uuid.Parse(chi.URLParam(r, name))
	if err != nil {
		return uuid.Nil, httpx.ErrNotFound
	}
	return id, nil
}

func (h *Handler) CollectionRoutes(r chi.Router) {
	r.Get("/", httpx.Handler(h.list))
	r.Post("/", httpx.Handler(h.create))
}

// ItemRoutes registers routes under /invitations/{id}.
func (h *Handler) ItemRoutes(r chi.Router) {
	r.Get("/", httpx.Handler(h.get))
	r.Delete("/", httpx.Handler(h.delete))
	r.Get("/draft", httpx.Handler(h.getDraft))
	r.Patch("/draft", httpx.Handler(h.saveDraft))
	r.Put("/template", httpx.Handler(h.setTemplate))
	r.Get("/slug-check", httpx.Handler(h.slugCheck))
	r.Put("/slug", httpx.Handler(h.setSlug))
	r.Patch("/settings", httpx.Handler(h.settings))
	r.Post("/publish", httpx.Handler(h.publish))
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	u := auth.UserFrom(r.Context())
	list, err := h.svc.List(r.Context(), u.ID)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"invitations": list})
	return nil
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Bride    string `json:"bride"`
		Groom    string `json:"groom"`
		Template string `json:"template"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	if in.Template == "" {
		in.Template = "sage"
	}
	inv, err := h.svc.Create(r.Context(), auth.UserFrom(r.Context()).ID, in.Bride, in.Groom, in.Template)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"invitation": inv})
	return nil
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	inv, err := h.svc.Get(r.Context(), h.db, auth.UserFrom(r.Context()).ID, id)
	if err != nil {
		return err
	}
	resp := map[string]any{"invitation": inv}
	if a := auth.ActingAdminFrom(r.Context()); a != nil {
		resp["admin_view"] = a
	}
	httpx.JSON(w, http.StatusOK, resp)
	return nil
}

func (h *Handler) delete(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	u := auth.UserFrom(r.Context())
	if err := h.svc.Delete(r.Context(), u.ID, id); err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &u.ID, audit.DeleteInv, "invitation:"+id.String(), nil)
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

func (h *Handler) getDraft(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	c, at, err := h.svc.GetDraft(r.Context(), auth.UserFrom(r.Context()).ID, id)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"content": c, "updated_at": at})
	return nil
}

func (h *Handler) saveDraft(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	var in struct {
		Content json.RawMessage `json:"content"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	var c Content
	dec := json.NewDecoder(bytesReader(in.Content))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&c); err != nil {
		return httpx.ErrBadJSON
	}
	at, err := h.svc.SaveDraft(r.Context(), auth.UserFrom(r.Context()).ID, id, &c)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true, "updated_at": at})
	return nil
}

func (h *Handler) setTemplate(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	var in struct {
		Template string `json:"template"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	inv, err := h.svc.SetTemplate(r.Context(), auth.UserFrom(r.Context()).ID, id, in.Template)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"invitation": inv,
		"requires_premium": inv.TemplateTier == "premium" && inv.PackageCode != "premium"})
	return nil
}

func (h *Handler) settings(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	var in struct {
		IsPrivate bool `json:"is_private"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	inv, err := h.svc.SetPrivate(r.Context(), auth.UserFrom(r.Context()).ID, id, in.IsPrivate)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"invitation": inv})
	return nil
}

func (h *Handler) publish(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	u := auth.UserFrom(r.Context())
	res, err := h.svc.Publish(r.Context(), u.ID, id)
	if err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &u.ID, audit.Publish, "invitation:"+id.String(), map[string]any{"version": res.Version, "revision": res.IsRevision})
	inv, err := h.svc.Get(r.Context(), h.db, u.ID, id)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"result": res, "invitation": inv})
	return nil
}

func bytesReader(b []byte) *bytes.Reader { return bytes.NewReader(b) }

func (h *Handler) slugCheck(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	slug, msg := NormalizeSlug(r.URL.Query().Get("slug"))
	if msg != "" {
		httpx.JSON(w, http.StatusOK, map[string]any{"slug": slug, "available": false, "reason": msg})
		return nil
	}
	ok, err := h.svc.SlugAvailable(r.Context(), auth.UserFrom(r.Context()).ID, id, slug)
	if err != nil {
		return err
	}
	out := map[string]any{"slug": slug, "available": ok}
	if !ok {
		out["reason"] = "Sudah dipakai undangan lain"
	}
	httpx.JSON(w, http.StatusOK, out)
	return nil
}

func (h *Handler) setSlug(w http.ResponseWriter, r *http.Request) error {
	id, err := ParseID(r, "id")
	if err != nil {
		return err
	}
	var in struct {
		Slug string `json:"slug"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	slug, msg := NormalizeSlug(in.Slug)
	if msg != "" {
		return httpx.Validation(map[string]string{"slug": msg})
	}
	u := auth.UserFrom(r.Context())
	inv, old, err := h.svc.ChangeSlug(r.Context(), u.ID, id, slug)
	if err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &u.ID, audit.SlugChange, "invitation:"+id.String(), map[string]any{"from": old, "to": slug})
	httpx.JSON(w, http.StatusOK, map[string]any{"invitation": inv, "old_slug": old})
	return nil
}
