import type { Metadata } from 'next'
import LoginForm from './login-form'

export const metadata: Metadata = { title: 'Sign in' }

export default function LoginPage() {
  return (
    <>
      <header className="flex h-16 items-center border-b border-black/10 px-6 sm:px-10">
        <span className="text-xs font-medium uppercase text-black/50">Invoice operations</span>
      </header>
      <LoginForm />
    </>
  )
}
