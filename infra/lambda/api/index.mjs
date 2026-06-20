import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { SignJWT, jwtVerify } from "jose";
import {
  buildUsernameReminder,
  genericRecoveryMessage,
  sendAccountEmail,
  withPreview,
} from "./email.mjs";

const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const tableName = process.env.MAIN_TABLE_NAME;
const jwtSecret = process.env.JWT_SECRET;
const jwtIssuer = process.env.JWT_ISSUER || "flappy-bird-api";
const tokenTtlSeconds = Number(process.env.JWT_TTL_SECONDS || 60 * 60 * 24 * 7);

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^[a-zA-Z0-9_]{3,20}$/;

function buildHeaders(origin = "*") {
  return {
    "content-type": "application/json",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers":
      "authorization,content-type,x-requested-with",
  };
}

function response(statusCode, body, origin) {
  return {
    statusCode,
    headers: buildHeaders(origin),
    body: JSON.stringify(body),
  };
}

function parseJsonBody(rawBody) {
  if (!rawBody) return {};
  try {
    return JSON.parse(rawBody);
  } catch {
    return null;
  }
}

function normalizeEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function normalizeUsername(username) {
  return String(username || "").trim();
}

function leaderboardSortKey(score) {
  const inverted = Math.max(0, 999999 - Number(score || 0));
  return `${String(inverted).padStart(6, "0")}`;
}

async function hashPassword(password, salt) {
  const derived = crypto.pbkdf2Sync(
    password,
    salt,
    120000,
    32,
    "sha256"
  );
  return derived.toString("hex");
}

function createSalt() {
  return crypto.randomBytes(16).toString("hex");
}

async function signToken(user) {
  const secret = new TextEncoder().encode(jwtSecret);
  return new SignJWT({
    sub: user.userId,
    username: user.username,
    email: user.email,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(jwtIssuer)
    .setIssuedAt()
    .setExpirationTime(`${tokenTtlSeconds}s`)
    .sign(secret);
}

async function verifyToken(token) {
  const secret = new TextEncoder().encode(jwtSecret);
  const { payload } = await jwtVerify(token, secret, {
    issuer: jwtIssuer,
  });
  return {
    userId: payload.sub,
    username: payload.username,
    email: payload.email,
  };
}

function getBearerToken(event) {
  const header =
    event?.headers?.authorization || event?.headers?.Authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

async function getUserProfile(userId) {
  const result = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: {
        pk: `USER#${userId}`,
        sk: "PROFILE",
      },
    })
  );
  return result.Item || null;
}

function publicUser(profile) {
  return {
    userId: profile.userId,
    username: profile.username,
    email: profile.email,
    bestScore: profile.bestScore || 0,
    gamesPlayed: profile.gamesPlayed || 0,
    createdAt: profile.createdAt,
  };
}

const usernameTakenMessage =
  "Username is already in use. Pick another name.";

function isTransactionCanceled(error) {
  return error?.name === "TransactionCanceledException";
}

async function resolveRegistrationConflict(email, username, origin) {
  const emailLookup = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: { pk: `EMAIL#${email}`, sk: "LOOKUP" },
    })
  );
  if (emailLookup.Item) {
    return response(409, { error: "Email is already registered." }, origin);
  }

  const usernameLookup = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: { pk: `USERNAME#${username.toLowerCase()}`, sk: "LOOKUP" },
    })
  );
  if (usernameLookup.Item) {
    return response(409, { error: usernameTakenMessage }, origin);
  }

  return null;
}

async function handleRegister(body, origin) {
  const email = normalizeEmail(body.email);
  const username = normalizeUsername(body.username);
  const password = String(body.password || "");

  if (!emailPattern.test(email)) {
    return response(400, { error: "A valid email address is required." }, origin);
  }
  if (!usernamePattern.test(username)) {
    return response(
      400,
      { error: "Username must be 3-20 characters (letters, numbers, underscore)." },
      origin
    );
  }
  if (password.length < 8) {
    return response(400, { error: "Password must be at least 8 characters." }, origin);
  }

  const emailLookup = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: { pk: `EMAIL#${email}`, sk: "LOOKUP" },
    })
  );
  if (emailLookup.Item) {
    return response(409, { error: "Email is already registered." }, origin);
  }

  const usernameLookup = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: { pk: `USERNAME#${username.toLowerCase()}`, sk: "LOOKUP" },
    })
  );
  if (usernameLookup.Item) {
    return response(409, { error: usernameTakenMessage }, origin);
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const salt = createSalt();
  const passwordHash = await hashPassword(password, salt);

  try {
    await dynamo.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: tableName,
              Item: {
                pk: `USER#${userId}`,
                sk: "PROFILE",
                userId,
                email,
                username,
                passwordHash,
                salt,
                bestScore: 0,
                gamesPlayed: 0,
                createdAt: now,
                updatedAt: now,
              },
              ConditionExpression: "attribute_not_exists(pk)",
            },
          },
          {
            Put: {
              TableName: tableName,
              Item: {
                pk: `EMAIL#${email}`,
                sk: "LOOKUP",
                userId,
                email,
                username,
              },
              ConditionExpression: "attribute_not_exists(pk)",
            },
          },
          {
            Put: {
              TableName: tableName,
              Item: {
                pk: `USERNAME#${username.toLowerCase()}`,
                sk: "LOOKUP",
                userId,
                email,
                username,
              },
              ConditionExpression: "attribute_not_exists(pk)",
            },
          },
        ],
      })
    );
  } catch (error) {
    if (isTransactionCanceled(error)) {
      const conflict = await resolveRegistrationConflict(email, username, origin);
      if (conflict) {
        return conflict;
      }
    }
    throw error;
  }

  const token = await signToken({ userId, username, email });
  return response(
    201,
    {
      token,
      user: {
        userId,
        username,
        email,
        bestScore: 0,
        gamesPlayed: 0,
      },
    },
    origin
  );
}

async function handleLogin(body, origin) {
  const identifier = String(body.identifier || body.email || body.username || "")
    .trim();
  const password = String(body.password || "");

  if (!identifier || !password) {
    return response(400, { error: "Identifier and password are required." }, origin);
  }

  let lookupKey;
  if (identifier.includes("@")) {
    lookupKey = { pk: `EMAIL#${normalizeEmail(identifier)}`, sk: "LOOKUP" };
  } else {
    lookupKey = {
      pk: `USERNAME#${identifier.toLowerCase()}`,
      sk: "LOOKUP",
    };
  }

  const lookup = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: lookupKey,
    })
  );

  if (!lookup.Item?.userId) {
    return response(401, { error: "Invalid credentials." }, origin);
  }

  const profile = await getUserProfile(lookup.Item.userId);
  if (!profile) {
    return response(401, { error: "Invalid credentials." }, origin);
  }

  const passwordHash = await hashPassword(password, profile.salt);
  if (passwordHash !== profile.passwordHash) {
    return response(401, { error: "Invalid credentials." }, origin);
  }

  const token = await signToken(profile);
  return response(200, { token, user: publicUser(profile) }, origin);
}

async function handleMe(event, origin) {
  const token = getBearerToken(event);
  if (!token) {
    return response(401, { error: "Authorization token is required." }, origin);
  }

  let authUser;
  try {
    authUser = await verifyToken(token);
  } catch {
    return response(401, { error: "Invalid or expired token." }, origin);
  }

  const profile = await getUserProfile(authUser.userId);
  if (!profile) {
    return response(404, { error: "User not found." }, origin);
  }

  return response(200, { user: publicUser(profile) }, origin);
}

async function handleSubmitScore(event, body, origin) {
  const token = getBearerToken(event);
  if (!token) {
    return response(401, { error: "Authorization token is required." }, origin);
  }

  let authUser;
  try {
    authUser = await verifyToken(token);
  } catch {
    return response(401, { error: "Invalid or expired token." }, origin);
  }

  const score = Number(body.score);
  if (!Number.isFinite(score) || score < 0 || score > 9999) {
    return response(400, { error: "Score must be a number between 0 and 9999." }, origin);
  }

  const profile = await getUserProfile(authUser.userId);
  if (!profile) {
    return response(404, { error: "User not found." }, origin);
  }

  const now = new Date().toISOString();
  const isBest = score > (profile.bestScore || 0);

  await dynamo.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        pk: `SCORE#${authUser.userId}`,
        sk: `RUN#${now}`,
        userId: authUser.userId,
        username: profile.username,
        score,
        playedAt: now,
      },
    })
  );

  const updateExpression = isBest
    ? "SET bestScore = :score, gamesPlayed = if_not_exists(gamesPlayed, :zero) + :one, updatedAt = :now"
    : "SET gamesPlayed = if_not_exists(gamesPlayed, :zero) + :one, updatedAt = :now";

  const expressionValues = isBest
    ? { ":score": score, ":zero": 0, ":one": 1, ":now": now }
    : { ":zero": 0, ":one": 1, ":now": now };

  const updated = await dynamo.send(
    new UpdateCommand({
      TableName: tableName,
      Key: { pk: `USER#${authUser.userId}`, sk: "PROFILE" },
      UpdateExpression: updateExpression,
      ExpressionAttributeValues: expressionValues,
      ReturnValues: "ALL_NEW",
    })
  );

  if (isBest) {
    await dynamo.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          pk: "LEADERBOARD",
          sk: `USER#${authUser.userId}`,
          gsi1pk: "LEADERBOARD",
          gsi1sk: leaderboardSortKey(score),
          userId: authUser.userId,
          username: profile.username,
          bestScore: score,
          updatedAt: now,
        },
      })
    );
  }

  return response(
    200,
    {
      score,
      isBest,
      bestScore: updated.Attributes?.bestScore || profile.bestScore || 0,
      gamesPlayed: updated.Attributes?.gamesPlayed || 0,
    },
    origin
  );
}

async function handleLeaderboard(event, origin) {
  const limit = Math.min(
    100,
    Math.max(1, Number(event?.queryStringParameters?.limit || 50))
  );

  const result = await dynamo.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: "gsi1",
      KeyConditionExpression: "gsi1pk = :pk",
      ExpressionAttributeValues: { ":pk": "LEADERBOARD" },
      ScanIndexForward: true,
      Limit: limit,
    })
  );

  const entries = (result.Items || []).map((item, index) => ({
    rank: index + 1,
    userId: item.userId,
    username: item.username,
    bestScore: item.bestScore,
    updatedAt: item.updatedAt,
  }));

  return response(200, { entries, count: entries.length }, origin);
}

function hashResetCode(code) {
  return crypto.createHash("sha256").update(String(code)).digest("hex");
}

function createResetCode() {
  return String(crypto.randomInt(100000, 999999));
}

async function lookupUserByEmail(email) {
  const lookup = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: { pk: `EMAIL#${email}`, sk: "LOOKUP" },
    })
  );
  if (!lookup.Item?.userId) return null;
  return getUserProfile(lookup.Item.userId);
}

async function handleForgotUsername(body, origin) {
  const email = normalizeEmail(body.email);
  if (!emailPattern.test(email)) {
    return response(400, { error: "A valid email address is required." }, origin);
  }

  const profile = await lookupUserByEmail(email);
  const message = genericRecoveryMessage();

  if (profile) {
    const reminder = buildUsernameReminder(profile.username);
    const text = [
      "Flappy Bird Global — username reminder",
      "",
      reminder,
      "",
      "Use this username on the login page with your password.",
      "If you forgot your password, use the password reset option on the login page.",
    ].join("\n");

    const delivery = await sendAccountEmail({
      to: email,
      subject: "Your Flappy Bird username",
      text,
      html: `<p>${reminder}</p><p>Use this username on the login page with your password.</p><p>If you forgot your password, use password reset on the login page.</p>`,
    });

    return response(
      200,
      withPreview({ message }, delivery),
      origin
    );
  }

  return response(200, { message }, origin);
}

async function handleForgotPassword(body, origin) {
  const email = normalizeEmail(body.email);
  if (!emailPattern.test(email)) {
    return response(400, { error: "A valid email address is required." }, origin);
  }

  const message = genericRecoveryMessage();
  const profile = await lookupUserByEmail(email);

  if (profile) {
    const code = createResetCode();
    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60;

    await dynamo.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          pk: `RESET#password#${email}`,
          sk: "TOKEN",
          userId: profile.userId,
          codeHash: hashResetCode(code),
          createdAt: new Date().toISOString(),
          expiresAt,
        },
      })
    );

    const text = [
      "Flappy Bird Global — password reset",
      "",
      `Your reset code is: ${code}`,
      "This code expires in 60 minutes.",
      "",
      "Enter this code on the reset password page with your new password.",
    ].join("\n");

    const delivery = await sendAccountEmail({
      to: email,
      subject: "Your Flappy Bird password reset code",
      text,
      html: `<p>Your reset code is <strong>${code}</strong>.</p><p>It expires in 60 minutes.</p>`,
    });

    return response(
      200,
      withPreview({ message }, delivery),
      origin
    );
  }

  return response(200, { message }, origin);
}

async function handleResetPassword(body, origin) {
  const email = normalizeEmail(body.email);
  const code = String(body.code || "").trim();
  const newPassword = String(body.newPassword || body.password || "");

  if (!emailPattern.test(email)) {
    return response(400, { error: "A valid email address is required." }, origin);
  }
  if (!/^\d{6}$/.test(code)) {
    return response(400, { error: "A valid 6-digit reset code is required." }, origin);
  }
  if (newPassword.length < 8) {
    return response(400, { error: "New password must be at least 8 characters." }, origin);
  }

  const resetRecord = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: { pk: `RESET#password#${email}`, sk: "TOKEN" },
    })
  );

  if (!resetRecord.Item) {
    return response(400, { error: "Invalid or expired reset code." }, origin);
  }

  if (resetRecord.Item.codeHash !== hashResetCode(code)) {
    return response(400, { error: "Invalid or expired reset code." }, origin);
  }

  const profile = await getUserProfile(resetRecord.Item.userId);
  if (!profile) {
    return response(400, { error: "Invalid or expired reset code." }, origin);
  }

  const salt = createSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  const now = new Date().toISOString();

  await dynamo.send(
    new UpdateCommand({
      TableName: tableName,
      Key: { pk: `USER#${profile.userId}`, sk: "PROFILE" },
      UpdateExpression:
        "SET passwordHash = :passwordHash, salt = :salt, updatedAt = :now",
      ExpressionAttributeValues: {
        ":passwordHash": passwordHash,
        ":salt": salt,
        ":now": now,
      },
    })
  );

  await dynamo.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        pk: `RESET#password#${email}`,
        sk: "TOKEN",
        userId: profile.userId,
        codeHash: "USED",
        expiresAt: Math.floor(Date.now() / 1000) + 60,
      },
    })
  );

  return response(
    200,
    { message: "Password updated successfully. You can log in with your new password." },
    origin
  );
}

async function handleMyRank(event, origin) {
  const token = getBearerToken(event);
  if (!token) {
    return response(401, { error: "Authorization token is required." }, origin);
  }

  let authUser;
  try {
    authUser = await verifyToken(token);
  } catch {
    return response(401, { error: "Invalid or expired token." }, origin);
  }

  const profile = await getUserProfile(authUser.userId);
  if (!profile) {
    return response(404, { error: "User not found." }, origin);
  }

  const leaderboardItem = await dynamo.send(
    new GetCommand({
      TableName: tableName,
      Key: {
        pk: "LEADERBOARD",
        sk: `USER#${authUser.userId}`,
      },
    })
  );

  if (!leaderboardItem.Item) {
    return response(
      200,
      {
        rank: null,
        bestScore: profile.bestScore || 0,
        gamesPlayed: profile.gamesPlayed || 0,
        message: "Play a game and set a score to appear on the leaderboard.",
      },
      origin
    );
  }

  const betterScores = await dynamo.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: "gsi1",
      KeyConditionExpression: "gsi1pk = :pk AND gsi1sk < :sortKey",
      ExpressionAttributeValues: {
        ":pk": "LEADERBOARD",
        ":sortKey": leaderboardSortKey(profile.bestScore),
      },
      Select: "COUNT",
    })
  );

  return response(
    200,
    {
      rank: (betterScores.Count || 0) + 1,
      bestScore: profile.bestScore || 0,
      gamesPlayed: profile.gamesPlayed || 0,
      username: profile.username,
    },
    origin
  );
}

export async function handler(event) {
  const origin = event?.headers?.origin || "*";
  const routeKey = event?.requestContext?.routeKey || "";
  const method = event?.requestContext?.http?.method;

  if (method === "OPTIONS") {
    return response(200, { ok: true }, origin);
  }

  if (!tableName || !jwtSecret) {
    return response(
      500,
      { error: "Lambda environment is missing MAIN_TABLE_NAME or JWT_SECRET." },
      origin
    );
  }

  if (routeKey === "GET /health") {
    return response(
      200,
      {
        ok: true,
        service: "flappy-bird-api",
        timestamp: new Date().toISOString(),
      },
      origin
    );
  }

  const body = parseJsonBody(event.body);

  try {
    if (routeKey === "POST /auth/register") {
      if (body === null) return response(400, { error: "Invalid JSON body." }, origin);
      return await handleRegister(body, origin);
    }

    if (routeKey === "POST /auth/login") {
      if (body === null) return response(400, { error: "Invalid JSON body." }, origin);
      return await handleLogin(body, origin);
    }

    if (routeKey === "GET /auth/me") {
      return await handleMe(event, origin);
    }

    if (routeKey === "POST /auth/forgot-username") {
      if (body === null) return response(400, { error: "Invalid JSON body." }, origin);
      return await handleForgotUsername(body, origin);
    }

    if (routeKey === "POST /auth/forgot-password") {
      if (body === null) return response(400, { error: "Invalid JSON body." }, origin);
      return await handleForgotPassword(body, origin);
    }

    if (routeKey === "POST /auth/reset-password") {
      if (body === null) return response(400, { error: "Invalid JSON body." }, origin);
      return await handleResetPassword(body, origin);
    }

    if (routeKey === "POST /scores") {
      if (body === null) return response(400, { error: "Invalid JSON body." }, origin);
      return await handleSubmitScore(event, body, origin);
    }

    if (routeKey === "GET /leaderboard") {
      return await handleLeaderboard(event, origin);
    }

    if (routeKey === "GET /users/me/rank") {
      return await handleMyRank(event, origin);
    }

    return response(404, { error: "Route not found." }, origin);
  } catch (error) {
    console.error("Unhandled API error", error);
    return response(500, { error: "Internal server error." }, origin);
  }
}
