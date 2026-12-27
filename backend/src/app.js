import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, param, query, validationResult } from "express-validator";

import { User, Challenge, SavingsDay } from "./models.js";

export const app = express();

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed"));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// Basic cross-origin request protection
app.use((req, res, next) => {
  const unsafeMethods = ["POST", "PUT", "PATCH", "DELETE"];

  if (!unsafeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.get("Origin");

  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ message: "Origin not allowed" });
  }

  next();
});

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

const check = (...rules) => [
  ...rules,
  (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: errors.array()[0].msg,
      });
    }

    next();
  },
];

// Corrected text validation
const text = (field, label) =>
  body(field)
    .isString()
    .withMessage(`${label} must be text`)
    .bail()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage(`${label} needs 2–60 characters`);

const mail = body("email")
  .isString()
  .withMessage("Email must be text")
  .bail()
  .trim()
  .isEmail()
  .withMessage("Enter a valid email")
  .normalizeEmail();

const strong = (field) =>
  body(field)
    .isString()
    .withMessage("Password must be text")
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage("Password must contain 8–72 characters")
    .bail()
    .matches(/(?=.*[A-Za-z])(?=.*\d)/)
    .withMessage("Password needs at least one letter and one number");

const publicUser = (user) => ({
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

function signIn(res, user, remember = false) {
  const token = jwt.sign(
    {
      id: user.id,
      ver: Number(user.tokenVersion || 0),
    },
    process.env.JWT_SECRET,
    {
      expiresIn: remember ? "30d" : "1d",
    },
  );

  res.cookie("token", token, {
    ...cookieOptions,
    ...(remember ? { maxAge: 30 * 24 * 60 * 60 * 1000 } : {}),
  });

  return res.json(publicUser(user));
}

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

const auth = async (req, res, next) => {
  try {
    const token = req.cookies.token;

    if (!token) {
      return res.status(401).json({ message: "Please log in" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("tokenVersion");

    if (!user || Number(user.tokenVersion || 0) !== Number(decoded.ver || 0)) {
      return res.status(401).json({ message: "Please log in again" });
    }

    req.uid = user.id;
    next();
  } catch {
    res.status(401).json({ message: "Please log in" });
  }
};

const limit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: {
    message: "Too many attempts. Try again later.",
  },
});

// --------------------------------------------------
// HEALTH CHECK
// --------------------------------------------------

app.get("/api/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;

  res.status(connected ? 200 : 503).json({
    status: connected ? "healthy" : "unavailable",
    database: connected ? "connected" : "disconnected",
    environment: process.env.NODE_ENV,
  });
});

// --------------------------------------------------
// REGISTER
// --------------------------------------------------

app.post(
  "/api/auth/register",
  limit,
  check(
    text("name", "Name"),
    mail,
    strong("password"),
    body("confirmPassword")
      .isString()
      .withMessage("Please confirm your password")
      .bail()
      .custom((value, { req }) => value === req.body.password)
      .withMessage("Passwords do not match"),
  ),
  async (req, res) => {
    const { name, email, password } = req.body;

    if (await User.exists({ email })) {
      fail(409, "Email is already registered");
    }

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 12),
    });

    res.status(201);
    signIn(res, user);
  },
);

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

app.post(
  "/api/auth/login",
  limit,
  check(
    mail,
    body("password")
      .isString()
      .withMessage("Password must be text")
      .bail()
      .notEmpty()
      .withMessage("Enter your password"),
    body("remember").optional().isBoolean(),
  ),
  async (req, res) => {
    const user = await User.findOne({
      email: req.body.email,
    }).select("+password tokenVersion");

    if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
      fail(401, "Wrong email or password");
    }

    signIn(res, user, req.body.remember === true);
  },
);

// --------------------------------------------------
// LOGOUT
// --------------------------------------------------

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("token", cookieOptions);
  res.status(204).end();
});

// --------------------------------------------------
// CURRENT USER
// --------------------------------------------------

app.get(["/api/auth/me", "/api/users/profile"], auth, async (req, res) => {
  const user = await User.findById(req.uid);

  if (!user) {
    return res.status(401).json({ message: "Please log in" });
  }

  res.json(publicUser(user));
});

// --------------------------------------------------
// UPDATE PROFILE
// --------------------------------------------------

app.put(
  "/api/users/profile",
  auth,
  check(text("name", "Name")),
  async (req, res) => {
    const user = await User.findByIdAndUpdate(
      req.uid,
      { name: req.body.name.trim() },
      { new: true, runValidators: true },
    );

    if (!user) {
      fail(404, "User not found");
    }

    res.json(publicUser(user));
  },
);

// --------------------------------------------------
// CHANGE PASSWORD
// --------------------------------------------------

app.put(
  "/api/users/change-password",
  limit,
  auth,
  check(
    body("current")
      .isString()
      .withMessage("Current password must be text")
      .bail()
      .notEmpty()
      .withMessage("Enter your current password"),
    strong("password"),
  ),
  async (req, res) => {
    const user = await User.findById(req.uid).select("+password");

    if (!user) {
      fail(404, "User not found");
    }

    if (!(await bcrypt.compare(req.body.current, user.password))) {
      fail(400, "Current password is wrong");
    }

    user.password = await bcrypt.hash(req.body.password, 12);
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;

    await user.save();

    res.clearCookie("token", cookieOptions);
    res.status(204).end();
  },
);

// --------------------------------------------------
// CHALLENGE OWNERSHIP
// --------------------------------------------------

const id = check(param("id").isMongoId().withMessage("Invalid challenge ID"));

const own = async (req, res, next) => {
  const challenge = await Challenge.findOne({
    _id: req.params.id,
    userId: req.uid,
  });

  if (!challenge) {
    return res.status(404).json({
      message: "Challenge not found",
    });
  }

  req.challenge = challenge;
  next();
};

const challengeName = text("name", "Challenge name");

// --------------------------------------------------
// CREATE CHALLENGE
// --------------------------------------------------

app.post(
  "/api/challenges",
  auth,
  check(
    challengeName,
    body("startDate")
      .isISO8601({ strict: true })
      .isLength({ min: 10, max: 10 })
      .withMessage("Pick a valid start date"),
  ),
  async (req, res) => {
    const startDate = new Date(`${req.body.startDate}T00:00:00.000Z`);

    const endDate = new Date(startDate.getTime() + 365 * 24 * 60 * 60 * 1000);

    const session = await mongoose.startSession();

    let createdChallenge;

    try {
      await session.withTransaction(async () => {
        const [challenge] = await Challenge.create(
          [
            {
              userId: req.uid,
              name: req.body.name.trim(),
              startDate,
              endDate,
              targetAmount: 6679500,
            },
          ],
          { session },
        );

        const days = Array.from({ length: 365 }, (_, index) => ({
          challengeId: challenge._id,
          userId: req.uid,
          dayNumber: index + 1,
          amount: (index + 1) * 100,
        }));

        await SavingsDay.insertMany(days, { session });

        createdChallenge = challenge;
      });
    } finally {
      await session.endSession();
    }

    res.status(201).json(createdChallenge);
  },
);

// --------------------------------------------------
// GET ALL CHALLENGES
// --------------------------------------------------

app.get("/api/challenges", auth, async (req, res) => {
  const challenges = await Challenge.find({
    userId: req.uid,
  }).sort("-startDate");

  res.json(challenges);
});

// --------------------------------------------------
// GET, UPDATE AND DELETE ONE CHALLENGE
// --------------------------------------------------

app
  .route("/api/challenges/:id")
  .all(auth, id, own)

  .get((req, res) => {
    res.json(req.challenge);
  })

  .put(check(challengeName), async (req, res) => {
    req.challenge.name = req.body.name.trim();

    res.json(await req.challenge.save());
  })

  .delete(async (req, res) => {
    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        await SavingsDay.deleteMany(
          { challengeId: req.challenge._id },
          { session },
        );

        await Challenge.deleteOne(
          {
            _id: req.challenge._id,
            userId: req.uid,
          },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    res.status(204).end();
  });

// --------------------------------------------------
// GET SAVINGS DAYS
// --------------------------------------------------

app.get("/api/challenges/:id/savings", auth, id, own, async (req, res) => {
  const days = await SavingsDay.find({
    challengeId: req.challenge._id,
    userId: req.uid,
  })
    .sort("dayNumber")
    .select("dayNumber amount status completedAt");

  res.json(days);
});

// --------------------------------------------------
// COMPLETE OR UNDO A SAVINGS DAY
// --------------------------------------------------

for (const [action, from, to] of [
  ["complete", "pending", "completed"],
  ["undo", "completed", "pending"],
]) {
  app.post(
    `/api/challenges/:id/savings/:dayNumber/${action}`,
    auth,
    id,
    check(
      param("dayNumber")
        .isInt({ min: 1, max: 365 })
        .withMessage("Day must be between 1 and 365"),
    ),
    own,
    async (req, res) => {
      const session = await mongoose.startSession();

      let updatedDay;

      try {
        await session.withTransaction(async () => {
          updatedDay = await SavingsDay.findOneAndUpdate(
            {
              challengeId: req.challenge._id,
              userId: req.uid,
              dayNumber: Number(req.params.dayNumber),
              status: from,
            },
            {
              status: to,
              completedAt: to === "completed" ? new Date() : null,
            },
            {
              new: true,
              session,
            },
          );

          if (!updatedDay) {
            fail(409, `Day is already ${to}`);
          }

          const completedCount = await SavingsDay.countDocuments({
            challengeId: req.challenge._id,
            userId: req.uid,
            status: "completed",
          }).session(session);

          await Challenge.updateOne(
            {
              _id: req.challenge._id,
              userId: req.uid,
            },
            {
              status: completedCount === 365 ? "completed" : "active",
            },
            { session },
          );
        });
      } finally {
        await session.endSession();
      }

      res.json(updatedDay);
    },
  );
}

// --------------------------------------------------
// DASHBOARD
// --------------------------------------------------

app.get("/api/dashboard/:id", auth, id, own, async (req, res) => {
  const days = await SavingsDay.find({
    challengeId: req.challenge._id,
    userId: req.uid,
  }).lean();

  const completedDays = days.filter((day) => day.status === "completed");

  const savedPaise = completedDays.reduce(
    (total, day) => total + day.amount,
    0,
  );

  const months = {};

  for (const day of completedDays) {
    if (!day.completedAt) continue;

    const month = day.completedAt.toISOString().slice(0, 7);

    months[month] = (months[month] || 0) + day.amount;
  }

  const monthlySavings = Object.entries(months).map(([month, amountPaise]) => ({
    month,
    amount: amountPaise / 100,
    amountPaise,
  }));

  const recent = [...completedDays]
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .slice(0, 5);

  res.json({
    saved: savedPaise / 100,
    target: req.challenge.targetAmount / 100,
    savedPaise,
    targetPaise: req.challenge.targetAmount,
    completed: completedDays.length,
    pending: days.length - completedDays.length,
    months: monthlySavings,
    recent,
  });
});

// --------------------------------------------------
// SAVINGS HISTORY
// --------------------------------------------------

app.get(
  "/api/history",
  auth,
  check(
    query("challengeId")
      .optional()
      .isMongoId()
      .withMessage("Invalid challenge ID"),

    query("day")
      .optional()
      .isInt({ min: 1, max: 365 })
      .withMessage("Day must be between 1 and 365"),

    query("page")
      .optional()
      .isInt({ min: 1, max: 100000 })
      .withMessage("Invalid page number"),

    query("sort")
      .optional()
      .isIn(["newest", "oldest", "high", "low"])
      .withMessage("Invalid sort option"),
  ),
  async (req, res) => {
    const { challengeId, day, sort, page } = req.query;

    const filter = {
      userId: req.uid,
      status: "completed",
    };

    if (challengeId) {
      const challenge = await Challenge.exists({
        _id: challengeId,
        userId: req.uid,
      });

      if (!challenge) {
        fail(404, "Challenge not found");
      }

      filter.challengeId = challengeId;
    }

    if (day) {
      filter.dayNumber = Number(day);
    }

    const sortOptions = {
      newest: "-completedAt",
      oldest: "completedAt",
      high: "-amount",
      low: "amount",
    };

    const currentPage = Number(page || 1);
    const sortBy = sortOptions[sort] || "-completedAt";

    const [items, total] = await Promise.all([
      SavingsDay.find(filter)
        .sort(sortBy)
        .skip((currentPage - 1) * 10)
        .limit(10)
        .populate("challengeId", "name"),

      SavingsDay.countDocuments(filter),
    ]);

    res.json({
      items,
      page: currentPage,
      pages: Math.max(1, Math.ceil(total / 10)),
      total,
    });
  },
);

// --------------------------------------------------
// 404 HANDLER
// --------------------------------------------------

app.use((req, res) => {
  res.status(404).json({
    message: "Not found",
  });
});

// --------------------------------------------------
// GLOBAL ERROR HANDLER
// --------------------------------------------------

app.use((err, req, res, next) => {
  const status = err.code === 11000 ? 409 : err.status || 500;

  if (status === 500) {
    console.error(err);
  }

  res.status(status).json({
    message:
      status === 500
        ? "Something went wrong"
        : err.code === 11000
          ? "Already exists"
          : err.message,
  });
});
