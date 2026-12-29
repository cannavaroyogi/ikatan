-- Vertical MP4 "story" videos of a Motion Story invitation, rendered one at a time by the worker + renderer.
-- The table doubles as the render queue (oldest 'queued' first, claimed with FOR UPDATE SKIP LOCKED).
-- Files live in storage as media/reel-<id>.mp4 and are removed by the worker's daily cleanup after expires_at.
CREATE TABLE reel_videos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SET NULL (not CASCADE): when an invitation is deleted its rows stay so the worker can still remove the files.
  invitation_id UUID REFERENCES invitations(id) ON DELETE SET NULL,
  requested_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_name    TEXT NOT NULL DEFAULT '' CHECK (char_length(guest_name) <= 60),
  status        TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','rendering','done','failed','expired')),
  attempts      SMALLINT NOT NULL DEFAULT 0,
  public_path   TEXT,
  size_bytes    BIGINT,
  error         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at    TIMESTAMPTZ,
  finished_at   TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ
);
CREATE INDEX reel_videos_queue_idx ON reel_videos (created_at) WHERE status = 'queued';
CREATE INDEX reel_videos_invitation_idx ON reel_videos (invitation_id, created_at DESC);
