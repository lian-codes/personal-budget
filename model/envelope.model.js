import mongoose from "mongoose";

const envelopeSchema = new mongoose.Schema({
    envId:{
        type: String,
        required: [true, "Invalid envId"],
        unique: true
    },
    envelope: {
        type: String,
        required: [true, "Envelope name is required"],
        maxlength: [100, "Envelope name cannot exceed 100 characters"],
    },
    category: { 
        type: String,
        required: [true, "Category is required"],
        enum: {
            values: ['Income', 'Savings', 'Bills', 'Expenses'],
            message: 'Invalid category'
        }
    }, 
    limit: {
        type: Number,
        required: [true, "Limit is required"],
        min: [0, "Limit must be a positive number"],
    },
    used: {
        type: Number,
        default: 0,
        min: [0, "Used amount cannot be negative"],
    }
}, 
    { 
        timestamps: true, // adds createdAt and updatedAt
        toJSON: { virtuals: true }, // ensures virtuals are included when converting to JSON
        toObject: { virtuals: true }, // ensures virtuals are included when converting to a plain object
    },
    
);

// .index is for looking up the structure of the data in the database

envelopeSchema.virtual('remaining').get(function () {
    if (this.limit === undefined || this.used === undefined) {
        return undefined;
    }
    return this.limit - this.used;
});

// .virtual computes derived fields on read instead of storing redundant values, preventing out-of-sync data and extra writes.

envelopeSchema.virtual('usagePercentage').get(function () {
    if (this.limit === 0) {
        return 0; // Avoid division by zero
    }
    return (this.used / this.limit) * 100;
});

envelopeSchema.virtual('overBudget').get(function () {
    if (this.limit === undefined || this.used === undefined) {
        return null; // Return null if either limit or used is undefined
    } else if (this.used > this.limit) {
        const exceededAmount = this.used - this.limit; 
        return `You have exceeded the limit by ${exceededAmount}`;
    } else {
        return null; // Return null if not over budget
    }
});


const Envelope = mongoose.model("Envelope", envelopeSchema);

export default Envelope;