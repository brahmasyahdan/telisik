'use client';
import { useState, useContext } from 'react';
import { Input, Button, Card, CardHeader, CardBody } from '@heroui/react';
import { ChevronRight, Eye, EyeOff } from 'lucide-react';
import { signUp, signIn, AuthForm } from './authControl';
import { isValidEmail, isValidPassword } from './validate';
import { Link } from '@/src/i18n/routing';
import { AuthMessages } from '@/types/user';
import { TokenContext } from '@/utils/TokenProvider';
import { useRouter } from '@/src/i18n/routing';
import { LocaleCodeType } from '@/types/locale';
import Footer from '@/components/Footer';
import { isApiError } from '@/lib/api/client';

type Props = {
  isSignup: boolean;
  messages: AuthMessages;
  locale: LocaleCodeType;
};

export default function AuthPage({ isSignup, messages, locale }: Props) {
  const router = useRouter();
  const context = useContext(TokenContext);
  const [user, setUser] = useState<AuthForm>({
    name: '',
    email: '',
    password: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const togglePasswordVisibility = () => setIsPasswordVisible(!isPasswordVisible);

  const validate = async () => {
    if (!isValidEmail(user.email)) {
      setErrorMessage(messages.invalidEmail);
      return;
    }

    if (!isValidPassword(user.password)) {
      setErrorMessage(messages.invalidPassword);
      return;
    }

    if (isSignup) {
      if (!user.name) {
        setErrorMessage(messages.usernameEmpty);
        return;
      }

      if (user.password !== confirmPassword) {
        setErrorMessage(messages.passwordDoesNotMatch);
        return;
      }
    }

    await submit();
  };

  const submit = async () => {
    setIsSubmitting(true);
    try {
      const token = isSignup ? await signUp(user, locale) : await signIn(user);
      context.setToken(token);
      context.storeTokenToLocalStorage(token);
      router.push('/account', { locale: token.user?.locale ?? locale });
    } catch (error: unknown) {
      if (isApiError(error) && error.isValidation) {
        if (isSignup && error.fieldError('email')) {
          setErrorMessage(messages.EmailAlreadyExist);
        } else if (!isSignup) {
          setErrorMessage(messages.signinError);
        } else {
          setErrorMessage(Object.values(error.errors)[0]?.[0] ?? messages.signupError);
        }
      } else if (isApiError(error) && error.status === 429) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(isSignup ? messages.signupError : messages.signinError);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex flex-col justify-around px-4">
      <Card className="w-full max-w-[480px] mx-auto">
        <CardHeader className="px-4 pt-4 pb-0 flex justify-between">
          <h4 className="font-bold text-large">{messages.title}</h4>
          <Button
            as={Link}
            href={isSignup ? '/account/signin' : '/account/signup'}
            locale={locale}
            color="primary"
            variant="light"
            endContent={<ChevronRight size={16} />}
          >
            {messages.linkTitle}
          </Button>
        </CardHeader>
        <CardBody className="overflow-visible px-4 pt-0 pb-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              validate();
            }}
          >
            {errorMessage && <div className="my-3 text-danger">{errorMessage}</div>}
            <Input
              isRequired
              type="email"
              label={messages.email}
              autoComplete="email"
              className="mt-3"
              onChange={(e) => {
                setUser({
                  ...user,
                  email: e.target.value,
                });
              }}
            />
            {isSignup && (
              <Input
                isRequired
                type="username"
                label={messages.username}
                autoComplete="username"
                className="mt-3"
                onChange={(e) => {
                  setUser({
                    ...user,
                    name: e.target.value,
                  });
                }}
              />
            )}
            <Input
              label={messages.password}
              variant="bordered"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              className="mt-3"
              type={isPasswordVisible ? 'text' : 'password'}
              endContent={
                <button className="focus:outline-none" type="button" onClick={togglePasswordVisibility}>
                  {isPasswordVisible ? <Eye size={20} /> : <EyeOff size={20} />}
                </button>
              }
              onChange={(e) => {
                setUser({
                  ...user,
                  password: e.target.value,
                });
              }}
            />
            {isSignup && (
              <Input
                label={messages.confirmPassword}
                variant="bordered"
                autoComplete="new-password"
                className="mt-3"
                type={isPasswordVisible ? 'text' : 'password'}
                endContent={
                  <button className="focus:outline-none" type="button" onClick={togglePasswordVisibility}>
                    {isPasswordVisible ? <Eye size={20} /> : <EyeOff size={20} />}
                  </button>
                }
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                }}
              />
            )}

            <div className="flex justify-end items-center mt-3">
              <Button color="primary" type="submit" isLoading={isSubmitting}>
                {messages.submitTitle}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
      <Footer locale={locale} />
    </div>
  );
}
