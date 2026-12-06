/**
 * DataSource สำหรับ TypeORM CLI เท่านั้น (npm run db:migrate / db:revert)
 * ใช้ DIRECT_URL (Supabase session pooler, port 5432) และไม่ import "server-only"
 */
import { config } from "dotenv";
import { DataSource } from "typeorm";
import { buildDataSourceOptions } from "./options";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

const cliDataSource = new DataSource(buildDataSourceOptions(process.env.DIRECT_URL ?? process.env.DATABASE_URL));

export default cliDataSource;
