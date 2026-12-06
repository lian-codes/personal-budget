import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
    date: {
        type: Date,
        default: Date.now,
        required: [true, 'Transaction date is required'],
        validate: {
            // Ensure that the transaction date is not in the future
            validator: function (value) {
                return value <= new Date();
            },
            message: 'Transaction date cannot be in the future'
        }
    }, 

    category: {
        type: String,
        enum: ['Income', 'Savings', 'Bills', 'Transactions'],
        required: [true, 'Transaction category is required'],
    },

    // TO BE CONTINUED: Add more fields for the transaction model as needed, such as amount, description, etc.
    envelope: {
        type: String,
        required: [true, 'Transaction envelope is required'],
    },

    description: {
        type: String,
        required: [true, 'Transaction description is required'],
        maxlength: [200, 'Transaction description cannot exceed 200 characters'],
    },

    amount: {
        type: Number,
        required: [true, 'Transaction amount is required'],
        min: [0, 'Transaction amount must be a positive number'],
    },
});

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction;