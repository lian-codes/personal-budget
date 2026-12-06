import mongoose from "mongoose";

const envelopeSchema = new mongoose.Schema({
    envelope: {
        type: String,
        required: [true, "Envelope name is required"],
        maxlength: [100, "Envelope name cannot exceed 100 characters"],
    },
    category: { 
        type: String,
        required: [true, "Category is required"],
        enum: {
            values: ['Income', 'Savings', 'Bills', 'Transactions'],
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
        validate: {
            validator: function (value) {
                return value <= this.limit;
            },
            message: 'Used amount cannot exceed the limit'
        }
    }
}, 
    { 
        timestamps: true, // adds createdAt and updatedAt
        toJSON: { virtuals: true }, // ensures virtuals are included when converting to JSON
        toObject: { virtuals: true }, // ensures virtuals are included when converting to a plain object
    },
    
);

// .index is for looking up the structure of the data in the database
envelopeSchema.index({ envelope: 1, category: 1 }, { unique: true });

envelopeSchema.virtual('remaining').get(function () {
    if (this.limit === undefined || this.used === undefined) {
        return undefined;
    }
    return this.limit - this.used;
});

//.virtual is for creating a virtual property that is not stored in the database but can be computed from existing data.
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