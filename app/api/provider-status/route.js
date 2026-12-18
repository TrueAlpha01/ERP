import { NextResponse } from 'next/server';

export async function GET() {
  const providers = [];

  if (process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    providers.push('whatsapp');
  }
  if (process.env.INFOBIP_API_KEY) {
    providers.push('infobip');
  }
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
    providers.push('twilio');
  }
  providers.push('textbelt');

  const preferred = (process.env.MESSAGING_PROVIDER || '').toLowerCase();

  return NextResponse.json({
    configuredProviders: providers,
    preferredProvider: preferred || 'textbelt',
    activeProvider: providers[0] || 'textbelt',
    hasConfiguredProvider: true
  });
}
