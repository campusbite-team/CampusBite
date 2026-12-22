-- Unaccented name and address, maintained by PostgreSQL itself. Built-in functions only: the unaccent
-- extension needs install rights on hosting and lives in a single schema.
-- NFD splits "ơ" into "o" plus combining marks, which are then removed. "đ" has no decomposition.
ALTER TABLE "Restaurant" ADD COLUMN "searchText" TEXT NOT NULL GENERATED ALWAYS AS (
  lower(translate(
    regexp_replace(normalize("name" || ' ' || "address", NFD), '[\u0300-\u036f]', '', 'g'),
    'Đđ', 'Dd'
  ))
) STORED;
