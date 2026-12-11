import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Crown, Eye, EyeOff, KeyRound, Lock, MessageCircle, Phone, Send, Smartphone, UserRound } from 'lucide-react'
import { getWhatsAppUrl, normalizePhoneDigits, type AdminAccount } from '../data'

interface LoginPageProps {
  accounts: AdminAccount[]
  onLogin: (account: AdminAccount) => void
  onResetPassword: (accountId: string, newPassword: string) => void
}

type AuthScreenMode = 'password' | 'otp' | 'forgot'

interface PendingOtp {
  accountId: string
  phone: string
  code: string
  expiresAt: number
}

const generateOtpCode = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const values = new Uint32Array(1)
    crypto.getRandomValues(values)
    return String(100000 + (values[0] % 900000))
  }
  return String(100000 + (Date.now() % 900000))
}

const maskPhone = (phone: string) => {
  const digits = normalizePhoneDigits(phone)
  if (digits.length < 4) return phone
  return `${'•'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`
}

export default function LoginPage({ accounts, onLogin, onResetPassword }: LoginPageProps) {
  const [mode, setMode] = useState<AuthScreenMode>('password')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [mobileInput, setMobileInput] = useState('')
  const [otpInput, setOtpInput] = useState('')
  const [pendingOtp, setPendingOtp] = useState<PendingOtp | null>(null)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const findAccountByIdentifier = (raw: string) => {
    const trimmed = raw.trim().toLowerCase()
    const digits = normalizePhoneDigits(raw)
    return accounts.find(account =>
      account.username.trim().toLowerCase() === trimmed
      || (account.email && account.email.trim().toLowerCase() === trimmed)
      || (digits.length >= 10 && normalizePhoneDigits(account.phone) === digits),
    )
  }

  const findAccountByMobile = (raw: string) => {
    const digits = normalizePhoneDigits(raw)
    if (digits.length < 10) return undefined
    return accounts.find(account => normalizePhoneDigits(account.phone) === digits)
  }

  const switchMode = (nextMode: AuthScreenMode) => {
    setMode(nextMode)
    setError('')
    setNotice('')
    setOtpInput('')
    setPendingOtp(null)
    setNewPassword('')
    setConfirmPassword('')
  }

  const handlePasswordSubmit = (event: FormEvent) => {
    event.preventDefault()
    setNotice('')
    const matched = findAccountByIdentifier(identifier)

    if (!matched || matched.password !== password) {
      setError('Invalid username/mobile or password.')
      return
    }
    if (!matched.active) {
      setError('This account is currently disabled.')
      return
    }
    setError('')
    onLogin(matched)
  }

  const dispatchOtpFor = (targetAccount: AdminAccount | undefined, channelLabel: 'login' | 'password reset') => {
    if (!targetAccount) {
      setError(mode === 'otp'
        ? 'No account found with this mobile number.'
        : 'No account found with this mobile number or username.')
      return
    }
    if (!targetAccount.active) {
      setError('This account is currently disabled.')
      return
    }
    if (normalizePhoneDigits(targetAccount.phone).length < 10) {
      setError('No valid mobile number is registered on this account.')
      return
    }
    const code = generateOtpCode()
    setPendingOtp({
      accountId: targetAccount.id,
      phone: targetAccount.phone,
      code,
      expiresAt: Date.now() + 5 * 60_000,
    })
    setOtpInput('')
    setError('')
    setNotice(`6-digit OTP generated for ${maskPhone(targetAccount.phone)} (${channelLabel}).`)
  }

  const handleOtpLoginSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!pendingOtp) {
      dispatchOtpFor(findAccountByMobile(mobileInput), 'login')
      return
    }
    if (Date.now() > pendingOtp.expiresAt) {
      setError('OTP expired. Please click Resend OTP.')
      return
    }
    if (otpInput.trim() !== pendingOtp.code) {
      setError('Incorrect OTP. Please verify and try again.')
      return
    }
    const account = accounts.find(item => item.id === pendingOtp.accountId)
    if (!account || !account.active) {
      setError('Account is unavailable or disabled.')
      return
    }
    setError('')
    onLogin(account)
  }

  const handleForgotSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!pendingOtp) {
      dispatchOtpFor(findAccountByIdentifier(mobileInput), 'password reset')
      return
    }
    if (Date.now() > pendingOtp.expiresAt) {
      setError('OTP expired. Please send a fresh OTP.')
      return
    }
    if (otpInput.trim() !== pendingOtp.code) {
      setError('Incorrect OTP code.')
      return
    }
    if (newPassword.trim().length < 4) {
      setError('New password must be at least 4 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.')
      return
    }
    const account = accounts.find(item => item.id === pendingOtp.accountId)
    if (!account) {
      setError('Account not found.')
      return
    }
    onResetPassword(account.id, newPassword)
    setMode('password')
    setIdentifier(account.username)
    setPassword('')
    setPendingOtp(null)
    setOtpInput('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setNotice('Password updated successfully. Sign in with your new password.')
  }

  return (
    <main className="auth-screen login-screen">
      <div className="login-container">
        <div className="login-brand-bar">
          <span className="brand-mark login-brand-mark"><Crown size={22} strokeWidth={2.3} /></span>
          <div className="brand-copy">
            <strong>vighnaharta</strong>
            <small>BOYS PG</small>
          </div>
        </div>

        <section className="panel login-glass-card" aria-label="Login">
          <div className="login-header">
            {mode === 'forgot' && (
              <button type="button" className="login-back-link" onClick={() => switchMode('password')}>
                <ArrowLeft size={14} /> Back to login
              </button>
            )}
            <h1>{mode === 'forgot' ? 'Reset password' : 'Login'}</h1>
            <p>
              {mode === 'password' && 'Sign in using your username, email, or mobile number.'}
              {mode === 'otp' && 'Sign in using a one-time verification code sent to your mobile.'}
              {mode === 'forgot' && 'Send an OTP to your registered mobile number to update your password.'}
            </p>
          </div>

          {mode !== 'forgot' && (
            <div className="tab-list login-mode-tabs" role="tablist" aria-label="Choose login method">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'password'}
                className={mode === 'password' ? 'is-active' : ''}
                onClick={() => switchMode('password')}
              >
                <Lock size={13} /> Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'otp'}
                className={mode === 'otp' ? 'is-active' : ''}
                onClick={() => switchMode('otp')}
              >
                <Smartphone size={13} /> Mobile OTP
              </button>
            </div>
          )}

          {mode === 'password' && (
            <form className="login-form" onSubmit={handlePasswordSubmit}>
              <label className="login-field-group">
                <span>Username, email, or mobile</span>
                <div className="underline-field login-underline-field">
                  <input
                    value={identifier}
                    onChange={event => {
                      setIdentifier(event.target.value)
                      setError('')
                    }}
                    placeholder="Enter username, email, or mobile"
                    autoComplete="username"
                    required
                    autoFocus
                  />
                  <UserRound size={16} />
                </div>
              </label>

              <label className="login-field-group">
                <span>Password</span>
                <div className="underline-field login-underline-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={event => {
                      setPassword(event.target.value)
                      setError('')
                    }}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="login-eye-button"
                    onClick={() => setShowPassword(current => !current)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <div className="login-forgot-row">
                <button type="button" className="login-forgot-link" onClick={() => switchMode('forgot')}>
                  Forgot password?
                </button>
              </div>

              {notice && (
                <p className="auth-message auth-message-success" role="status">
                  <CheckCircle2 size={14} /> {notice}
                </p>
              )}

              {error && (
                <p className="auth-message auth-message-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="button button-primary login-submit-btn">
                <Lock size={15} /> Sign in <ArrowRight size={16} />
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form className="login-form" onSubmit={handleOtpLoginSubmit}>
              <label className="login-field-group">
                <span>Registered mobile no.</span>
                <div className="underline-field login-underline-field">
                  <input
                    type="tel"
                    value={mobileInput}
                    onChange={event => {
                      setMobileInput(event.target.value)
                      setPendingOtp(null)
                      setError('')
                      setNotice('')
                    }}
                    placeholder="Enter 10-digit mobile number"
                    autoComplete="tel"
                    required
                    autoFocus
                  />
                  <Phone size={16} />
                </div>
              </label>

              {!pendingOtp ? (
                <button type="submit" className="button button-primary login-submit-btn">
                  <Send size={15} /> Send OTP <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  <div className="login-otp-preview">
                    <div>
                      <strong>OTP Ready ({maskPhone(pendingOtp.phone)})</strong>
                      <small>No SMS gateway connected in browser mode — local OTP: <code>{pendingOtp.code}</code></small>
                    </div>
                    <div className="login-otp-actions">
                      <a
                        className="button button-small button-whatsapp"
                        href={getWhatsAppUrl(pendingOtp.phone, `Your Vighnaharta Boys PG login OTP is ${pendingOtp.code}. Valid for 5 minutes.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle size={13} /> WhatsApp OTP
                      </a>
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        onClick={() => dispatchOtpFor(findAccountByMobile(mobileInput), 'login')}
                      >
                        Resend
                      </button>
                    </div>
                  </div>

                  <label className="login-field-group">
                    <span>Enter 6-digit OTP</span>
                    <div className="underline-field login-underline-field">
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={event => {
                          setOtpInput(event.target.value.replace(/\D/g, ''))
                          setError('')
                        }}
                        placeholder="6-digit OTP"
                        required
                        autoFocus
                      />
                      <KeyRound size={16} />
                    </div>
                  </label>

                  <button type="submit" className="button button-primary login-submit-btn">
                    <CheckCircle2 size={15} /> Verify OTP &amp; Sign in <ArrowRight size={16} />
                  </button>
                </>
              )}

              {notice && (
                <p className="auth-message auth-message-success" role="status">
                  <CheckCircle2 size={14} /> {notice}
                </p>
              )}

              {error && (
                <p className="auth-message auth-message-error" role="alert">
                  {error}
                </p>
              )}
            </form>
          )}

          {mode === 'forgot' && (
            <form className="login-form" onSubmit={handleForgotSubmit}>
              <label className="login-field-group">
                <span>Registered mobile no. or username</span>
                <div className="underline-field login-underline-field">
                  <input
                    value={mobileInput}
                    onChange={event => {
                      setMobileInput(event.target.value)
                      setPendingOtp(null)
                      setError('')
                      setNotice('')
                    }}
                    placeholder="Enter mobile number or username"
                    required
                    autoFocus
                  />
                  <Phone size={16} />
                </div>
              </label>

              {!pendingOtp ? (
                <button type="submit" className="button button-primary login-submit-btn">
                  <Send size={15} /> Send OTP <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  <div className="login-otp-preview">
                    <div>
                      <strong>Reset OTP ({maskPhone(pendingOtp.phone)})</strong>
                      <small>No SMS gateway connected in browser mode — local OTP: <code>{pendingOtp.code}</code></small>
                    </div>
                    <div className="login-otp-actions">
                      <a
                        className="button button-small button-whatsapp"
                        href={getWhatsAppUrl(pendingOtp.phone, `Your Vighnaharta Boys PG password reset OTP is ${pendingOtp.code}. Valid for 5 minutes.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle size={13} /> WhatsApp OTP
                      </a>
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        onClick={() => dispatchOtpFor(findAccountByIdentifier(mobileInput), 'password reset')}
                      >
                        Resend
                      </button>
                    </div>
                  </div>

                  <label className="login-field-group">
                    <span>Enter 6-digit OTP</span>
                    <div className="underline-field login-underline-field">
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={event => {
                          setOtpInput(event.target.value.replace(/\D/g, ''))
                          setError('')
                        }}
                        placeholder="6-digit OTP"
                        required
                        autoFocus
                      />
                      <KeyRound size={16} />
                    </div>
                  </label>

                  <label className="login-field-group">
                    <span>New password</span>
                    <div className="underline-field login-underline-field">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={event => {
                          setNewPassword(event.target.value)
                          setError('')
                        }}
                        placeholder="Enter new password"
                        required
                      />
                      <button
                        type="button"
                        className="login-eye-button"
                        onClick={() => setShowNewPassword(current => !current)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      >
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </label>

                  <label className="login-field-group">
                    <span>Confirm new password</span>
                    <div className="underline-field login-underline-field">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={event => {
                          setConfirmPassword(event.target.value)
                          setError('')
                        }}
                        placeholder="Confirm new password"
                        required
                      />
                      <Lock size={16} />
                    </div>
                  </label>

                  <button type="submit" className="button button-primary login-submit-btn">
                    <CheckCircle2 size={15} /> Verify OTP &amp; Update Password <ArrowRight size={16} />
                  </button>
                </>
              )}

              {notice && (
                <p className="auth-message auth-message-success" role="status">
                  <CheckCircle2 size={14} /> {notice}
                </p>
              )}

              {error && (
                <p className="auth-message auth-message-error" role="alert">
                  {error}
                </p>
              )}
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
