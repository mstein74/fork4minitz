-- Wirksame Rolle je Person und Serie: direkt eingetragen oder über eine Verzeichnisgruppe, die höchste gilt
CREATE VIEW series_access AS
SELECT series_id, user_id, (array_agg(role ORDER BY CASE role WHEN 'moderator' THEN 1 WHEN 'invited' THEN 2 ELSE 3 END))[1] AS role
FROM (
  SELECT series_id, user_id, role FROM series_members
  UNION ALL
  SELECT g.series_id, u.user_id, g.role FROM series_groups g JOIN user_groups u ON lower(u.name) = lower(g.name)
) AS access
GROUP BY series_id, user_id;
