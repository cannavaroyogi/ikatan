-- Owners can change their invitation link (/i/<slug>). Old links of a published invitation keep working: they are
-- kept here and redirect to the current slug. A slug is never in both tables for different invitations
-- (ChangeSlug takes an advisory lock per slug).
CREATE TABLE invitation_slug_aliases (
  slug          TEXT PRIMARY KEY,
  invitation_id UUID NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX invitation_slug_aliases_inv_idx ON invitation_slug_aliases (invitation_id);
ALTER TABLE invitations ADD COLUMN slug_changes INT NOT NULL DEFAULT 0;
