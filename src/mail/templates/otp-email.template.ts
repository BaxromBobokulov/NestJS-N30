// Oddiy HTML shablon. Kod faqat raqamlardan iborat, shuning uchun escape kerak emas.
export function otpEmailTemplate(code: string, ttlMinutes: number): string {
  return `<!DOCTYPE html>
<html lang="uz">
  <body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,sans-serif;color:#1f2933;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center">
          <table role="presentation" width="420" cellspacing="0" cellpadding="0"
            style="background:#ffffff;border-radius:8px;padding:32px;">
            <tr>
              <td>
                <h2 style="margin:0 0 16px;font-size:20px;">Emailingizni tasdiqlang</h2>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.5;">
                  Quyidagi kodni ilovaga kiriting:
                </p>
                <p style="margin:0 0 24px;font-size:32px;font-weight:bold;letter-spacing:8px;text-align:center;">
                  ${code}
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#616e7c;">
                  Kod ${ttlMinutes} daqiqa amal qiladi. Agar bu so'rovni siz yubormagan bo'lsangiz,
                  ushbu xatni e'tiborsiz qoldiring.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
