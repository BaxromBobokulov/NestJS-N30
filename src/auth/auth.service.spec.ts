import { BadRequestException, HttpException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { AuthService } from './auth.service.js';

type Row = {
  id: number;
  email: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  sentAt: Date;
};
type Where = Partial<{
  id: number;
  email: string;
  codeHash: string;
  sentAt: { lte: Date };
  attempts: { gte: number };
}>;

// Prisma'ning otp modeli o'rniga xotiradagi oddiy jadval
function createFakePrisma() {
  const rows: Row[] = [];
  let nextId = 1;
  const matches = (r: Row, w: Where) =>
    (w.id === undefined || r.id === w.id) &&
    (w.email === undefined || r.email === w.email) &&
    (w.codeHash === undefined || r.codeHash === w.codeHash) &&
    (w.sentAt === undefined || r.sentAt <= w.sentAt.lte) &&
    (w.attempts === undefined || r.attempts >= w.attempts.gte);

  const otp = {
    findUnique: vi.fn(async ({ where }: { where: { email: string } }) =>
      rows.find((r) => r.email === where.email) ?? null,
    ),
    create: vi.fn(async ({ data }: { data: Omit<Row, 'id'> }) => {
      if (rows.some((r) => r.email === data.email)) {
        throw new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      const row = { id: nextId++, ...data };
      rows.push(row);
      return row;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: Where; data: any }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const r of hit) {
        for (const [k, v] of Object.entries(data)) {
          (r as any)[k] = v && typeof v === 'object' && 'increment' in v ? (r as any)[k] + v.increment : v;
        }
      }
      return { count: hit.length };
    }),
    deleteMany: vi.fn(async ({ where }: { where: Where }) => {
      const before = rows.length;
      for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i], where)) rows.splice(i, 1);
      return { count: before - rows.length };
    }),
  };
  return { prisma: { otp } as any, rows };
}

describe('AuthService (OTP)', () => {
  const email = 'ali@gmail.com';
  let service: AuthService;
  let rows: Row[];
  let sendOtp: ReturnType<typeof vi.fn>;
  let sentCode: () => string;

  beforeEach(() => {
    vi.useRealTimers();
    const fake = createFakePrisma();
    rows = fake.rows;
    sendOtp = vi.fn(async () => {});
    sentCode = () => sendOtp.mock.calls.at(-1)![1] as string;
    service = new AuthService(fake.prisma, { sendOtp } as any);
  });

  it('6 xonali kod yuboradi, bazada faqat hash saqlanadi va javobda kod yo\'q', async () => {
    const res = await service.sendOtp(email);

    expect(sentCode()).toMatch(/^\d{6}$/);
    expect(rows).toHaveLength(1);
    expect(rows[0].codeHash).not.toContain(sentCode());
    expect(rows[0].codeHash).toMatch(/^\$2[aby]\$/);
    expect(JSON.stringify(res)).not.toContain(sentCode());
  });

  it("to'g'ri kod tasdiqlanadi va o'chiriladi, qayta ishlatib bo'lmaydi", async () => {
    await service.sendOtp(email);
    const code = sentCode();

    await expect(service.verifyOtp(email, code)).resolves.toEqual({ message: 'Email tasdiqlandi' });
    expect(rows).toHaveLength(0);
    await expect(service.verifyOtp(email, code)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("3 ta noto'g'ri urinishdan keyin kod bekor qilinadi", async () => {
    await service.sendOtp(email);
    const code = sentCode();
    const wrong = code === '000000' ? '111111' : '000000';

    for (let i = 0; i < 3; i++) {
      await expect(service.verifyOtp(email, wrong)).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(rows).toHaveLength(0);
    await expect(service.verifyOtp(email, code)).rejects.toBeInstanceOf(BadRequestException);
  });

  it("muddati o'tgan kod qabul qilinmaydi (2 daqiqa)", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await service.sendOtp(email);
    vi.advanceTimersByTime(2 * 60 * 1000 + 1);

    await expect(service.verifyOtp(email, sentCode())).rejects.toBeInstanceOf(BadRequestException);
    expect(rows).toHaveLength(0);
  });

  it('60 soniyadan oldin qayta yuborish 429 qaytaradi, keyin ruxsat beriladi', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await service.sendOtp(email);

    vi.advanceTimersByTime(59 * 1000);
    const err = await service.sendOtp(email).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(429);

    vi.advanceTimersByTime(1000);
    await service.sendOtp(email);
    expect(sendOtp).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(1);
    expect(rows[0].attempts).toBe(0);
  });

  it("xatolar sababni oshkor qilmaydi: kod yo'q va noto'g'ri kod bir xil xabar", async () => {
    const noCode = await service.verifyOtp(email, '123456').catch((e: Error) => e.message);
    await service.sendOtp(email);
    const wrong = sentCode() === '000000' ? '111111' : '000000';
    const wrongCode = await service.verifyOtp(email, wrong).catch((e: Error) => e.message);

    expect(noCode).toBe(wrongCode);
  });

  it("email yuborilmasa, kod o'chiriladi va umumiy xato qaytadi", async () => {
    sendOtp.mockRejectedValueOnce(new Error('SMTP down'));

    await expect(service.sendOtp(email)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(rows).toHaveLength(0);
  });
});
