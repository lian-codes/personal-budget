import mongoose from 'mongoose';
import { Envelope } from './envelope.model.js';

const transactionSchema = new mongoose.Schema({
  /*   trxId: {
        t
    }, */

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

    envelope: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Envelope',
        required: [true, 'Envelope is required'],
        validate: {
            validator: async function (value) {
                // Check if the provided ObjectId is valid and exists in the Envelope collection
               if (!mongoose.Types.ObjectId.isValid(value)) {
                   return false; // Invalid ObjectId format
               }

               // Check if the envelope exists in the database
               const envelopeModel = mongoose.model('Envelope');

               // Use the exists method to check if the envelope exists
               const envelopeExists = await envelopeModel.exists({ _id: value });
               return envelopeExists;
            },
            message: 'Invalid envelope ID'
        }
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