import mongoose from "mongoose";

const { Schema, model } = mongoose;

const commonOptions = {
  timestamps: true,
  versionKey: false,
};

// Reusable ObjectId reference
const reference = (modelName) => ({
  type: Schema.Types.ObjectId,
  ref: modelName,
  required: true,
});

// USER MODEL
const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  commonOptions,
);

// CHALLENGE MODEL
const challengeSchema = new Schema(
  {
    userId: {
      ...reference("User"),
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
      validate: {
        validator(value) {
          return this.startDate && value > this.startDate;
        },
        message: "End date must be after start date",
      },
    },

    // Target stored in paise: ₹66,795 = 6,679,500 paise
    targetAmount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Target must be a safe integer in paise",
      },
    },

    status: {
      type: String,
      enum: ["active", "completed"],
      default: "active",
    },
  },
  commonOptions,
);

challengeSchema.index({ userId: 1, startDate: -1 });

// SAVINGS DAY MODEL
const savingsDaySchema = new Schema(
  {
    challengeId: {
      ...reference("Challenge"),
      index: true,
    },

    userId: {
      ...reference("User"),
      index: true,
    },

    dayNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
      validate: {
        validator: Number.isInteger,
        message: "Day number must be an integer",
      },
    },

    // Amount stored in paise
    // Day 1 = 100 paise, Day 365 = 36,500 paise
    amount: {
      type: Number,
      required: true,
      min: 100,
      validate: {
        validator: Number.isSafeInteger,
        message: "Amount must be a safe integer in paise",
      },
    },

    status: {
      type: String,
      enum: ["pending", "completed"],
      default: "pending",
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  commonOptions,
);

// A challenge cannot contain the same day twice.
savingsDaySchema.index({ challengeId: 1, dayNumber: 1 }, { unique: true });

// Optimize user savings history queries.
savingsDaySchema.index({
  userId: 1,
  status: 1,
  completedAt: -1,
});

// EXPORT MODELS
export const User = mongoose.models.User || model("User", userSchema);

export const Challenge =
  mongoose.models.Challenge || model("Challenge", challengeSchema);

export const SavingsDay =
  mongoose.models.SavingsDay || model("SavingsDay", savingsDaySchema);
