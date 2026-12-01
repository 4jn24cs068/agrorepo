import crypto from 'crypto';

export class OtpServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'OtpServiceError';
  }
}

interface TwilioCredentials {
  accountSid: string;
  authToken: string;
  serviceSid: string;
}

interface DevelopmentChallenge {
  code: string;
  expiresAt: number;
  attempts: number;
}

const developmentChallenges = new Map<string, DevelopmentChallenge>();

export function normalizePhoneNumber(value: unknown): string | null {
  const phone = String(value ?? '').trim().replace(/[()\s-]/g, '');
  if (/^\d{10}$/.test(phone)) return `+91${phone}`;
  if (/^\+[1-9]\d{7,14}$/.test(phone)) return phone;
  return null;
}

function getTwilioCredentials(): TwilioCredentials | null {
  const credentials = {
    accountSid: process.env.TWILIO_ACCOUNT_SID?.trim() || '',
    authToken: process.env.TWILIO_AUTH_TOKEN?.trim() || '',
    serviceSid: process.env.TWILIO_VERIFY_SERVICE_SID?.trim() || '',
  };
  const configuredValues = Object.values(credentials).filter(Boolean).length;

  if (configuredValues === 0 && process.env.NODE_ENV !== 'production') return null;
  if (configuredValues !== 3) {
    throw new OtpServiceError('SMS verification is not configured on the server.', 503);
  }

  return credentials;
}

async function requestTwilioVerify(
  credentials: TwilioCredentials,
  endpoint: 'Verifications' | 'VerificationCheck',
  params: URLSearchParams
): Promise<{ status?: string; code?: number }> {
  let response: Response;
  try {
    response = await fetch(
      `https://verify.twilio.com/v2/Services/${encodeURIComponent(credentials.serviceSid)}/${endpoint}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${credentials.accountSid}:${credentials.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params,
      }
    );
  } catch {
    throw new OtpServiceError('Could not contact the SMS verification service.', 502);
  }

  let payload: { status?: string; code?: number };
  try {
    payload = (await response.json()) as { status?: string; code?: number };
  } catch {
    throw new OtpServiceError('The SMS verification service returned an invalid response.', 502);
  }

  if (!response.ok) {
    const invalidCode =
      endpoint === 'VerificationCheck' &&
      (response.status === 404 || payload.code === 20404 || payload.code === 60202);
    throw new OtpServiceError(
      invalidCode
        ? 'The verification code is invalid or expired.'
        : 'The SMS verification service could not complete the request.',
      invalidCode ? 400 : 502
    );
  }

  return payload;
}

export async function sendRegistrationOtp(phone: string): Promise<string | undefined> {
  const credentials = getTwilioCredentials();
  if (!credentials) {
    const code = String(crypto.randomInt(100000, 1000000));
    developmentChallenges.set(phone, {
      code,
      expiresAt: Date.now() + 10 * 60_000,
      attempts: 0,
    });
    return code;
  }

  await requestTwilioVerify(credentials, 'Verifications', new URLSearchParams({ To: phone, Channel: 'sms' }));
  return undefined;
}

export async function verifyRegistrationOtp(phone: string, code: string): Promise<boolean> {
  const credentials = getTwilioCredentials();
  if (!credentials) {
    const challenge = developmentChallenges.get(phone);
    if (!challenge || challenge.expiresAt <= Date.now() || challenge.attempts >= 5) {
      developmentChallenges.delete(phone);
      return false;
    }

    challenge.attempts += 1;
    if (challenge.code !== code) return false;
    developmentChallenges.delete(phone);
    return true;
  }

  const result = await requestTwilioVerify(
    credentials,
    'VerificationCheck',
    new URLSearchParams({ To: phone, Code: code })
  );
  return result.status === 'approved';
}
