CREATE FUNCTION mirror_organization() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO workspace (id, name, slug, logo) VALUES (NEW.id, NEW.name, NEW.slug, NEW.logo);
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE workspace SET name = NEW.name, slug = NEW.slug, logo = NEW.logo WHERE id = NEW.id;
  ELSE
    DELETE FROM workspace WHERE id = OLD.id;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mirror_organization AFTER INSERT OR UPDATE OF name, slug, logo OR DELETE ON organization
FOR EACH ROW EXECUTE FUNCTION mirror_organization();
--> statement-breakpoint
CREATE FUNCTION mirror_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Serialize against a concurrent profile update so a new membership can't copy stale fields.
    INSERT INTO workspace_member (id, workspace_id, user_id, role, display_name, image, email, username)
    SELECT NEW.id, NEW.organization_id, u.id, NEW.role, u.name, u.image, u.email, u.display_username
    FROM "user" u WHERE u.id = NEW.user_id FOR SHARE;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE workspace_member SET role = NEW.role WHERE id = NEW.id;
  ELSE
    DELETE FROM workspace_member WHERE id = OLD.id;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mirror_member AFTER INSERT OR UPDATE OF role OR DELETE ON member
FOR EACH ROW EXECUTE FUNCTION mirror_member();
--> statement-breakpoint
CREATE FUNCTION mirror_user_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE workspace_member
  SET display_name = NEW.name, image = NEW.image, email = NEW.email, username = NEW.display_username
  WHERE user_id = NEW.id;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mirror_user_profile AFTER UPDATE OF name, image, email, username, display_username ON "user"
FOR EACH ROW EXECUTE FUNCTION mirror_user_profile();
--> statement-breakpoint
CREATE FUNCTION mirror_organization_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO workspace_role (id, workspace_id, role, permission)
    VALUES (NEW.id, NEW.organization_id, NEW.role, NEW.permission::jsonb);
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE workspace_role SET workspace_id = NEW.organization_id, role = NEW.role, permission = NEW.permission::jsonb
    WHERE id = NEW.id;
  ELSE
    DELETE FROM workspace_role WHERE id = OLD.id;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mirror_organization_role AFTER INSERT OR UPDATE OR DELETE ON organization_role
FOR EACH ROW EXECUTE FUNCTION mirror_organization_role();
--> statement-breakpoint
-- Backfill existing auth rows; leave app-owned fields and previously mirrored rows alone.
DO $$
BEGIN
  INSERT INTO workspace (id, name, slug, logo)
  SELECT id, name, slug, logo FROM organization
  ON CONFLICT DO NOTHING;

  INSERT INTO workspace_member (id, workspace_id, user_id, role, display_name, image, email, username)
  SELECT m.id, m.organization_id, m.user_id, m.role, u.name, u.image, u.email, u.display_username
  FROM member m JOIN "user" u ON u.id = m.user_id
  ON CONFLICT DO NOTHING;

  INSERT INTO workspace_role (id, workspace_id, role, permission)
  SELECT id, organization_id, role, permission::jsonb FROM organization_role
  ON CONFLICT DO NOTHING;
END;
$$;