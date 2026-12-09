import { Router } from 'express';

const transactionsRouter = Router();

// GET : show all transactions
transactionsRouter.get('/', (req, res) => {
    res.send('Get all transactions');
});

// GET by monthYear : show all transactions in monthYear
transactionsRouter.get('/:monthYear', (req, res) => {
    res.send('Get all transactions');
});

// POST : create a new expense
transactionsRouter.post('/:monthYear', (req, res) => {
    // req.query.body/property
    res.send('Create a new expense');
});

// PUT : update an expense
transactionsRouter.put('/monthYear/:id', (req, res) => {
    res.send(`Update expense with id ${req.params.id}`);
});

// DELETE : delete an expense
transactionsRouter.delete('/:id', (req, res) => {
    res.send(`Delete expense with id ${req.params.id}`);
});

export default transactionsRouter;