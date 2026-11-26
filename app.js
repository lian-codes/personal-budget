import express from 'express';

const app = express();
const PORT = 3000;

app.listen(PORT, () => {
    console.log(`Server is running in port http://localhost:${PORT}`);
});


app.get('/', (req, res) => {
    res.send('Hello all!');
});

// npm --prefix D:\Code run dev
