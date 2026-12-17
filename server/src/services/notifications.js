exports.sendPush = async (tokens, title, body, data = {}) => {
  const messages = (tokens || []).filter(t => typeof t === 'string' && t.startsWith('ExponentPushToken[')).map(to => ({
    to,
    sound: 'default',
    title,
    body,
    data
  }));
  if (!messages.length) return;
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(messages)
    });
    if (!response.ok) console.error('Expo push delivery failed:', response.status);
  } catch (error) {
    console.error('Expo push delivery failed:', error.message);
  }
};
