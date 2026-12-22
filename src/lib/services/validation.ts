import { z } from 'astro/zod';
import { DomainError } from './errors';

/** Trimmed, length-bounded single value with a Vietnamese label for error messages. */
export const text = (label: string, max: number, min = 1) =>
  z
    .string({ required_error: `Vui lòng nhập ${label}.` })
    .trim()
    .min(min, min > 1 ? `${label} cần ít nhất ${min} ký tự.` : `Vui lòng nhập ${label}.`)
    .max(max, `${label} dài quá ${max} ký tự.`);

export const email = z
  .string({ required_error: 'Vui lòng nhập email.' })
  .trim()
  .toLowerCase()
  .email('Email không hợp lệ.')
  .max(200, 'Email quá dài.');

export const password = z
  .string({ required_error: 'Vui lòng nhập mật khẩu.' })
  .min(8, 'Mật khẩu cần ít nhất 8 ký tự.')
  .max(128, 'Mật khẩu dài quá 128 ký tự.');

export const phone = z
  .string({ required_error: 'Vui lòng nhập số điện thoại.' })
  .transform((value) => value.replace(/[\s.-]/g, ''))
  .pipe(z.string().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.'));

export function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new DomainError(result.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.');
  }
  return result.data;
}
