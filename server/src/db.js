import pg from 'pg';

// bigint (revision) and numeric stay strings; pg already does that by default.
export const createPool = (connectionString, max = 10) => new pg.Pool({ connectionString, max });
