import request from "supertest";
import express from "express";
import authRouter from "../src/auth/authRouter";
import { clearAuthAndHistory, db } from "../src/db";
import { setEmailSenderForTest, OtpEmailPayload } from "../src/auth/emailProvider";
import { verifyGoogleIdToken } from "../src/auth/authService";

const app = express();
app.use(express.json());
app.use(authRouter);

describe("Part 2: Email OTP Registration & Google Sign-In Backend", () => {
  let sentEmails: OtpEmailPayload[] = [];

  beforeEach(() => {
    clearAuthAndHistory();
    sentEmails = [];
    setEmailSenderForTest(async (payload) => {
      sentEmails.push(payload);
    });
  });

  afterEach(() => {
    setEmailSenderForTest(null);
  });

  test("returns truthful 503 EMAIL_NOT_CONFIGURED when email provider is not configured", async () => {
    setEmailSenderForTest(null);
    const prevFrom = process.env.EMAIL_FROM;
    delete process.env.EMAIL_FROM;

    const res = await request(app)
      .post("/api/v1/auth/otp/request")
      .send({ email: "unconfigured@example.com" });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("EMAIL_NOT_CONFIGURED");
    if (prevFrom === undefined) {
      delete process.env.EMAIL_FROM;
    } else {
      process.env.EMAIL_FROM = prevFrom;
    }
  });

  test("full OTP registration flow: request -> verify -> complete creates account and signs in", async () => {
    const email = "newuser@example.com";

    // 1. Request OTP
    const reqRes = await request(app)
      .post("/api/v1/auth/otp/request")
      .send({ email });
    expect(reqRes.status).toBe(200);
    expect(reqRes.body.success).toBe(true);
    expect(reqRes.body.code).toBeUndefined(); // Never return OTP in response
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe(email);
    const code = sentEmails[0].code;
    expect(code).toMatch(/^\d{6}$/);

    // Account must NOT exist before verification & completion
    const loginBefore = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: "Password123!" });
    expect(loginBefore.status).toBe(401);

    // 2. Verify OTP
    const verifyRes = await request(app)
      .post("/api/v1/auth/otp/verify")
      .send({ email, code });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.success).toBe(true);
    expect(typeof verifyRes.body.verificationToken).toBe("string");

    // 3. Complete registration
    const completeRes = await request(app)
      .post("/api/v1/auth/otp/complete")
      .send({
        email,
        verificationToken: verifyRes.body.verificationToken,
        password: "Password123!",
        name: "New User",
      });
    expect(completeRes.status).toBe(201);
    expect(completeRes.body.success).toBe(true);
    expect(completeRes.body.user.email).toBe(email);
    expect(completeRes.body.session.token).toMatch(/^op_sess_/);

    // 4. Reusing the same verificationToken must fail
    const reuseRes = await request(app)
      .post("/api/v1/auth/otp/complete")
      .send({
        email,
        verificationToken: verifyRes.body.verificationToken,
        password: "Password123!",
      });
    expect(reuseRes.status).toBe(400);
  });

  test("rejects invalid code and locks challenge after 5 failed attempts", async () => {
    const email = "bruteforce@example.com";
    await request(app).post("/api/v1/auth/otp/request").send({ email });
    const realCode = sentEmails[0].code;
    const wrongCode = realCode === "000000" ? "111111" : "000000";

    for (let i = 0; i < 4; i++) {
      const r = await request(app).post("/api/v1/auth/otp/verify").send({ email, code: wrongCode });
      expect(r.status).toBe(400);
    }

    // 5th wrong attempt triggers TOO_MANY_ATTEMPTS lock
    const fifth = await request(app).post("/api/v1/auth/otp/verify").send({ email, code: wrongCode });
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe("TOO_MANY_ATTEMPTS");

    // Even the real code is now rejected because challenge is consumed
    const afterLock = await request(app).post("/api/v1/auth/otp/verify").send({ email, code: realCode });
    expect(afterLock.status).toBe(400);
  });

  test("enforces resend cooldown and expired code rejection", async () => {
    const email = "cooldown@example.com";
    const first = await request(app).post("/api/v1/auth/otp/request").send({ email });
    expect(first.status).toBe(200);

    // Immediate resend is blocked by 60s cooldown
    const second = await request(app).post("/api/v1/auth/otp/request").send({ email });
    expect(second.status).toBe(429);
    expect(second.body.error.code).toBe("RESEND_COOLDOWN");

    // Force expiry in DB and verify rejection
    db.prepare(`UPDATE email_otp_challenges SET expires_at = ? WHERE email = ?`).run(
      new Date(Date.now() - 60_000).toISOString(),
      email
    );
    const expiredRes = await request(app)
      .post("/api/v1/auth/otp/verify")
      .send({ email, code: sentEmails[0].code });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.error.code).toBe("CODE_EXPIRED");
  });

  test("otp/request does not disclose whether an email is already registered", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "existing@example.com", password: "Password123!" });

    const r1 = await request(app).post("/api/v1/auth/otp/request").send({ email: "existing@example.com" });
    const r2 = await request(app).post("/api/v1/auth/otp/request").send({ email: "fresh@example.com" });

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.message).toBe(r2.body.message);
  });

  test("Google token validation rejects mock tokens in production and rejects missing GOOGLE_CLIENT_ID", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevClientId = process.env.GOOGLE_CLIENT_ID;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.GOOGLE_CLIENT_ID;
      await expect(verifyGoogleIdToken("mock_google_123_user@example.com")).rejects.toThrow(/prohibited/i);

      // Malformed/non-mock JWT when GOOGLE_CLIENT_ID is unset
      const fakeHeader = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1" })).toString("base64url");
      const fakePayload = Buffer.from(
        JSON.stringify({
          iss: "https://accounts.google.com",
          aud: "some-client",
          exp: Math.floor(Date.now() / 1000) + 3600,
          sub: "12345",
          email: "user@example.com",
          email_verified: true,
        })
      ).toString("base64url");
      await expect(verifyGoogleIdToken(`${fakeHeader}.${fakePayload}.sig`)).rejects.toThrow(/not configured/i);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.GOOGLE_CLIENT_ID = prevClientId;
    }
  });

  test("auth config reports email OTP enabled only with provider setup or test mock", async () => {
    const res = await request(app).get("/api/v1/auth/config");

    expect(res.status).toBe(200);
    expect(res.body.emailOtpEnabled).toBe(true);

    setEmailSenderForTest(null);
    const prevFrom = process.env.EMAIL_FROM;
    delete process.env.EMAIL_FROM;

    const unconfigured = await request(app).get("/api/v1/auth/config");
    expect(unconfigured.body.emailOtpEnabled).toBe(false);

    if (prevFrom === undefined) {
      delete process.env.EMAIL_FROM;
    } else {
      process.env.EMAIL_FROM = prevFrom;
    }
  });

  test("OTP request reports delivery failure without exposing provider secrets or an OTP code", async () => {
    setEmailSenderForTest(async () => {
      throw new Error("EMAIL_DELIVERY_FAILED: Resend HTTP 500");
    });

    const res = await request(app)
      .post("/api/v1/auth/otp/request")
      .send({ email: "delivery@example.com" });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("EMAIL_DELIVERY_FAILED");
    expect(res.body.code).toBeUndefined();
  });
});
