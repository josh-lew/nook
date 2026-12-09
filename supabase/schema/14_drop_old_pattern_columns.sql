-- Contract step for the Pattern model: Pattern Options (09_pattern_options.sql) and
-- Pattern Files (10_pattern_files.sql) replace the old single-pattern columns.
-- Existing data is test data only, so nothing is copied across before dropping.
-- The active_projects view uses `select *`, so drop it before altering columns and recreate it after.
begin;

drop view if exists active_projects;

alter table projects
  drop column if exists pattern_url,
  drop column if exists pattern_file_url;

create view active_projects as
  select * from projects where deleted_at is null;

commit;
