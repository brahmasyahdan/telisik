import { login, register } from '@/lib/api/auth';
import { sessionFromAuthResponse } from '@/utils/token';
import type { LocaleCodeType } from '@/types/locale';

export type AuthForm = {
  name: string;
  email: string;
  password: string;
};

async function signUp(form: AuthForm, locale?: LocaleCodeType) {
  const res = await register({ name: form.name, email: form.email, password: form.password, locale });
  return sessionFromAuthResponse(res);
}

async function signIn(form: AuthForm) {
  const res = await login({ email: form.email, password: form.password });
  return sessionFromAuthResponse(res);
}

export { signUp, signIn };
