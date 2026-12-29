DELETE FROM templates WHERE id IN (16, 17, 18) AND NOT EXISTS (SELECT 1 FROM invitations WHERE template_id IN (16, 17, 18));
