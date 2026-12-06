import express from 'express';
import connectDB from './config/db.js';

// Routers


// Middlewares
app.use(cors()); // allows requests from frontend 
app.use(express.json()); // translates incoming JSON requests into JavaScript objects


const app = express();
const PORT = 3000;

app.listen(PORT, async () => {
    console.log(`Server is running in port http://localhost:${PORT}`);

    await connectDB(); // Connect to the database when the server starts
});


app.get('/', (req, res) => {
    res.send('Hello all!');
});

// npm --prefix D:\Code run dev
