DELETE FROM templates t WHERE t.id BETWEEN 19 AND 30
  AND NOT EXISTS (SELECT 1 FROM invitations i WHERE i.template_id = t.id)
  AND NOT EXISTS (SELECT 1 FROM invitation_versions v WHERE v.template_id = t.id);
ALTER TABLE templates DROP COLUMN collection;
