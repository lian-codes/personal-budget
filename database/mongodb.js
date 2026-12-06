import mongoose from "mongoose";
import { DB_URI, NODE_ENV } from "../config/env.js";

if (!DB_URI) {
    throw new Error("DB_URI is not defined in the environment variables.");
}

const connectDB = async () => {
    try {
        await mongoose.connect(DB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });

        console.log(`Connected to MongoDB in "${NODE_ENV}" mode`);
    } catch (error) {
        console.error("Error connecting to MongoDB:", error);
        // 1 means exit the process with a failure code
        process.exit(1);
    }
};

export default connectDB;