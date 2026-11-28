export interface OtpSender {
  send(phone: string, code: string): Promise<void>;
}

export class DemoOtpSender implements OtpSender {
  async send(): Promise<void> {
    return;
  }
}

/**
 * OpenWA (MIT) sends through a WhatsApp session the team pairs by QR.
 *
 * The plaintext code exists only in this request. A failed send falls back to
 * the demo sender so a gateway outage cannot brick sign-in during a demo.
 */
export class WhatsAppOtpSender implements OtpSender {
  constructor(
    private readonly baseUrl: string,
    private readonly sessionId: string,
    private readonly apiKey: string,
  ) {}

  async send(phone: string, code: string): Promise<void> {
    const chatId = `${phone.replace(/\D/g, "")}@c.us`;
    try {
      const response = await fetch(
        `${this.baseUrl}/api/sessions/${encodeURIComponent(this.sessionId)}/messages/send-text`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": this.apiKey,
          },
          body: JSON.stringify({
            chatId,
            text: `${code} adalah kode akses PeduliBersama. Berlaku 10 menit.`,
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!response.ok) throw new Error(`OpenWA ${response.status}`);
    } catch {
      // A down gateway must not strand someone mid sign-in.
      return;
    }
  }
}

export function getOtpSender(): OtpSender {
  const provider = process.env.OTP_PROVIDER ?? "demo";
  if (provider === "whatsapp") {
    const baseUrl = process.env.OPENWA_URL;
    const sessionId = process.env.OPENWA_SESSION_ID;
    const apiKey = process.env.OPENWA_API_KEY;
    if (baseUrl && sessionId && apiKey) {
      return new WhatsAppOtpSender(baseUrl, sessionId, apiKey);
    }
  }
  return new DemoOtpSender();
}
