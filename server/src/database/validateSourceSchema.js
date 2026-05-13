require('dotenv').config();

const db = require('./database');

const expectedSchemas = {
  fonte_aniversarios: [
    'numero_contrato',
    'contratante',
    'nome_cliente',
    'celular',
    'nascimento',
    'tipo',
  ],
  fonte_lembretes: [
    'numero_contrato',
    'contratante',
    'celular',
    'tipo_mensalidade',
    'vencimento',
    'linha_digitavel',
    'tipo',
    'valor_titulo',
    'nome_pacote',
  ],
  fonte_atrasos: [
    'numero_contrato',
    'contratante',
    'celular',
    'tipo_mensalidade',
    'vencimento',
    'linha_digitavel',
    'tipo',
    'valor_titulo',
    'nome_pacote',
  ],
  fonte_suspensos: [
    'numero_contrato',
    'contratante',
    'celular',
    'data_suspensao',
    'tipo',
  ],
};

async function getColumns(tableName) {
  const { rows } = await db.query(
    `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
      ORDER BY ordinal_position
    `,
    [tableName]
  );

  return rows.map((row) => row.column_name);
}

async function validateSourceSchema() {
  const result = {};

  for (const [tableName, expectedColumns] of Object.entries(expectedSchemas)) {
    const actualColumns = await getColumns(tableName);
    const missing = expectedColumns.filter(
      (column) => !actualColumns.includes(column)
    );

    result[tableName] = {
      ok: missing.length === 0,
      missing,
      actualColumns,
    };
  }

  return result;
}

if (require.main === module) {
  validateSourceSchema()
    .then((result) => {
      console.table(
        Object.entries(result).map(([table, status]) => ({
          table,
          ok: status.ok,
          missing: status.missing.join(', '),
        }))
      );

      const failed = Object.values(result).some((status) => !status.ok);
      process.exit(failed ? 1 : 0);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = {
  expectedSchemas,
  validateSourceSchema,
};
