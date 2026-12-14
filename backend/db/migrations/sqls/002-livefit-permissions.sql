-- 使用英文代碼連接三張表。ID 一律由 PostgreSQL 產生。
INSERT INTO "SYSTEM_LIST" (name, cht_name) VALUES
  ('user_system', '會員前台'),
  ('coach_system', '教練管理'),
  ('admin_system', '後端管理平台')
ON CONFLICT (name) DO UPDATE SET cht_name = EXCLUDED.cht_name;

INSERT INTO "RBAC_RANGE" (name, cht_name, hint) VALUES
  ('member_center', '會員中心', ''),
  ('coach_profile', '教練資料', '編輯簡介、照片、教練資歷與專長。'),
  ('coach_courses', '課程管理', '查看、新增及編輯自己的課程。'),
  ('coach_revenue', '課程分潤', '查看每月分潤、報名人數與課程數。'),
  ('admin_user_management', '使用者管理', '查看會員名單，授予或撤銷教練資格。'),
  ('admin_skill_management', '教練技能管理', '新增或移除平台的教練技能。'),
  ('admin_role_management', '角色管理', '')
ON CONFLICT (name) DO UPDATE SET hint = EXCLUDED.hint;

INSERT INTO "SYSTEM_RANGE" (system_id, rbac_range_id)
SELECT s.id, r.id FROM (VALUES
  ('user_system', 'member_center'),
  ('coach_system', 'coach_profile'),
  ('coach_system', 'coach_courses'),
  ('coach_system', 'coach_revenue'),
  ('admin_system', 'admin_user_management'),
  ('admin_system', 'admin_skill_management'),
  ('admin_system', 'admin_role_management')
) AS v(system_name, range_name)
JOIN "SYSTEM_LIST" s ON s.name = v.system_name
JOIN "RBAC_RANGE" r ON r.name = v.range_name
ORDER BY r.id
ON CONFLICT (system_id, rbac_range_id) DO NOTHING;

-- 只有初次導入 RBAC 才建立預設角色，避免把取消過的勾選加回去。
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "ROLE") THEN
    INSERT INTO "ROLE" (name, cht_name, description) VALUES
      ('member', '一般會員', '購買方案、報名與查看自己的課程'),
      ('coach', '教練', '依授權項目管理自己的教練服務'),
      ('admin', '最高管理者', '管理使用者、角色與教練技能');

    INSERT INTO "ROLE_RANGE" (role_name, range_id)
    SELECT v.role_name, sr.id FROM (VALUES
      ('member', 'user_system', 'member_center'),
      ('coach', 'coach_system', 'coach_profile'),
      ('coach', 'coach_system', 'coach_courses'),
      ('coach', 'coach_system', 'coach_revenue'),
      ('admin', 'admin_system', 'admin_user_management'),
      ('admin', 'admin_system', 'admin_skill_management'),
      ('admin', 'admin_system', 'admin_role_management')
    ) AS v(role_name, system_name, range_name)
    JOIN "SYSTEM_LIST" s ON s.name = v.system_name
    JOIN "RBAC_RANGE" r ON r.name = v.range_name
    JOIN "SYSTEM_RANGE" sr ON sr.system_id = s.id AND sr.rbac_range_id = r.id;

    INSERT INTO "USER_ROLE" (user_id, role_name)
      SELECT id, 'member' FROM "USER"
      UNION ALL SELECT id, 'coach' FROM "USER" WHERE role = 'COACH';
  END IF;
END $$;
