const API_BASE = 'https://verify.twilio.com/v2/Services';

const getConfig = () => {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID) return null;
  return { accountSid: TWILIO_ACCOUNT_SID, authToken: TWILIO_AUTH_TOKEN, serviceSid: TWILIO_VERIFY_SERVICE_SID };
};

async function postTwilio(path, params) {
  const config = getConfig();
  if (!config) {
    const error = new Error('Phone verification is not configured on the server.');
    error.status = 503;
    throw error;
  }

  const credentials = Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64');
  const response = await fetch(`${API_BASE}/${config.serviceSid}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(10000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Twilio Verify request failed', { status: response.status, code: result.code });
    const error = new Error('Could not process the verification code. Check the Twilio Verify setup and trial recipient number.');
    error.status = 502;
    throw error;
  }
  return result;
}

const toE164India = phone => `+91${phone}`;

exports.isConfigured = () => Boolean(getConfig());
exports.start = phone => postTwilio('Verifications', {
  To: toE164India(phone),
  Channel: 'sms'
});
exports.check = (phone, code) => postTwilio('VerificationCheck', {
  To: toE164India(phone),
  Code: code
});
