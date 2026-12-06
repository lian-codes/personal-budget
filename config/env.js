import { config } from "dotenv";

config({ path: `.env.${process.env.NODE_ENV}.local` });

export const {
    NODE_ENV,
    PORT,
    SERVER_URL,
    DB_URI,
} = process.env;