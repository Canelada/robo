# Database

Arquivos relacionados ao PostgreSQL ficam nesta pasta.

- `database.js`: pool único usando `DATABASE_URL`.
- `schema.sql`: script único de criação/atualização das tabelas.
- `migrate.js`: aplica `schema.sql` no banco configurado.
- `validateSourceSchema.js`: validação das tabelas de origem genéricas.
- `seed/`: massa inicial/importável para um banco novo.
- `importData.js`: aplica os arquivos SQL de `seed/`.

`schema.sql` é a fonte oficial da estrutura do banco. Serviços de negócio devem
chamar o aplicador de schema ou validar a estrutura existente, mas não devem
manter `CREATE TABLE` duplicado.
