export interface OtpSender {
  send(phone: string, code: string): Promise<void>;
}

export class DemoOtpSender implements OtpSender {
  async send(): Promise<void> {
    return;
  }
}

export function getOtpSender(): OtpSender {
  const provider = process.env.OTP_PROVIDER ?? "demo";
  if (provider === "demo") return new DemoOtpSender();
  throw new Error("A real SMS provider needs human approval and a configured adapter");
}
