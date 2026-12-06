import { config } from "dotenv";

const env = process.env.NODE_ENV || "development";
config({ path: `.env.${env}.local` });

export const {
    NODE_ENV,
    PORT,
    SERVER_URL,
    DB_URI,
} = process.env;