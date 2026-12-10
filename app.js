import express from 'express';
import connectDB from './database/mongodb.js';
import cors from 'cors'; // Import the CORS middleware

// Routers
import envRouter from './router/envelope.router.js';
import trxRouter from './router/transaction.router.js';

const app = express();


// Middlewares
app.use(cors()); // allows requests from frontend 
app.use(express.json()); // translates incoming JSON requests into JavaScript objects



const PORT = 3000;

app.listen(PORT, async () => {
    console.log(`Server is running in port http://localhost:${PORT}`);

    await connectDB(); // Connect to the database when the server starts
});


app.get('/', (req, res) => {
    res.send('Hello all!');
});


app.use('/envelope', envRouter);
app.use('/transaction', trxRouter);

// npm --prefix D:\Code run dev
